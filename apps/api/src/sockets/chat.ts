import type { Server as HttpServer } from "node:http";
import { parse as parseCookie } from "cookie";
import { Server as SocketServer } from "socket.io";
import { z } from "zod";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import {
  canPairLiveEntries,
  computeLiveMatchSummary,
  type LiveQueueEntry,
} from "../modules/discovery/live-queue";
import { extractAvatarId } from "../utils/avatars";
import { calculateAge, sha256 } from "../utils/crypto";
import {
  findOrCreatePairConversation,
  getBlockedUserIds,
  hasLivePairCooldown,
  isBlockedBetween,
  oppositeGenderPreference,
  orderedPair,
} from "../utils/domain";
import { containsSuspiciousLink } from "../utils/safety-checks";
import { maybeSendOfflineWakeupEmail } from "../utils/mailer";
import {
  addOnlineSocket,
  getOnlineUserCount,
  removeOnlineSocket,
} from "../utils/presence";

const socketMessageSchema = z.object({
  conversationId: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

const roomSchema = z.object({
  conversationId: z.string().uuid(),
});

const liveJoinSchema = z.object({
  mode: z.enum(["friend", "dating"]),
  ageMin: z.number().int().min(18).max(99).optional(),
  ageMax: z.number().int().min(18).max(99).optional(),
  excludeIds: z.array(z.string().uuid()).max(50).optional(),
});

const liveQueue = new Map<string, LiveQueueEntry>();
const sendLimitMap = new Map<string, number[]>();
const queueLimitMap = new Map<string, number[]>();
const joinLimitMap = new Map<string, number[]>();
let activeIo: SocketServer | null = null;

function isRateLimited(
  bucket: Map<string, number[]>,
  userId: string,
  maxEvents: number,
  windowMs: number
) {
  const now = Date.now();
  if (bucket.size > 1000) {
    for (const [k, times] of bucket.entries()) {
      const valid = times.filter((ts) => now - ts < windowMs);
      if (valid.length === 0) bucket.delete(k);
      else bucket.set(k, valid);
    }
  }
  const recent = (bucket.get(userId) ?? []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxEvents) {
    bucket.set(userId, recent);
    return true;
  }
  recent.push(now);
  bucket.set(userId, recent);
  return false;
}

export function getLiveQueueCount() {
  return liveQueue.size;
}

export function disconnectUserSockets(userId: string, sessionId?: string) {
  liveQueue.delete(userId);
  if (!activeIo) return;
  for (const sock of activeIo.sockets.sockets.values()) {
    if (sock.data.userId === userId && (!sessionId || sock.data.sessionId === sessionId)) {
      sock.disconnect(true);
    }
  }
}

function toPeerCard(
  entry: LiveQueueEntry,
  summary: { compatibilityScore: number; reasons: string[] }
) {
  return {
    id: entry.userId,
    displayName: entry.displayName,
    age: entry.age,
    gender: entry.gender,
    bio: entry.bio,
    city: entry.city,
    area: entry.area,
    distanceKm: null,
    verified: entry.verified,
    avatarId: entry.photo,
    photos: [],
    interests: entry.interests,
    sharedInterests: [],
    reasons: summary.reasons,
    compatibilityScore: summary.compatibilityScore,
    incomingRequestId: null,
    activityLabel: "Active now",
    isOnline: true,
  };
}

export function attachChatSocket(httpServer: HttpServer) {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN.split(",").map((o) => o.trim()),
      credentials: true,
    },
  });
  activeIo = io;

  io.use(async (socket, next) => {
    try {
      const rawCookie = socket.handshake.headers.cookie ?? "";
      const parsed = parseCookie(rawCookie);
      const authToken =
        typeof socket.handshake.auth?.token === "string"
          ? socket.handshake.auth.token
          : undefined;
      const token = parsed[env.COOKIE_NAME] ?? authToken;
      if (!token) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      const session = await prisma.deviceSession.findUnique({
        where: { tokenHash: sha256(token) },
        include: {
          user: { select: { id: true, status: true, deletedAt: true } },
        },
      });

      if (
        !session ||
        session.revokedAt ||
        session.expiresAt <= new Date() ||
        session.user.deletedAt ||
        session.user.status !== "ACTIVE"
      ) {
        next(new Error("SESSION_INVALID"));
        return;
      }

      socket.data.userId = session.user.id;
      socket.data.sessionId = session.id;
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  function broadcastPresence() {
    io.emit("presence:update", {
      onlineCount: getOnlineUserCount(),
      liveQueueCount: liveQueue.size,
    });
  }

  io.on("connection", async (socket) => {
    const userId = socket.data.userId as string;
    addOnlineSocket(userId, socket.id);
    socket.join(`user:${userId}`);
    broadcastPresence();

    const memberships = await prisma.conversationMember.findMany({
      where: { userId },
      select: { conversationId: true },
    });
    for (const m of memberships) {
      socket.join(`conversation:${m.conversationId}`);
    }

    socket.on("smartmatch:join", async (payload, ack) => {
      if (isRateLimited(queueLimitMap, userId, 12, 60_000)) {
        ack?.({ error: "RATE_LIMITED", message: "Too many match attempts. Wait a moment." });
        return;
      }
      const parsed = liveJoinSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ error: "INVALID_REQUEST" });
        return;
      }

      const { mode } = parsed.data;
      const [viewer, blockedIds] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          include: {
            profile: true,
            modes: true,
            preferences: true,
            photos: { take: 1, orderBy: { position: "asc" } },
            interests: { include: { interest: true } },
            verification: {
              select: { livenessStatus: true, phoneVerified: true },
            },
          },
        }),
        getBlockedUserIds(userId),
      ]);

      if (
        !viewer ||
        !viewer.profile ||
        viewer.profile.isPaused ||
        viewer.profile.isHidden
      ) {
        ack?.({
          error: "PROFILE_UNAVAILABLE",
          message: "Profile is paused or incomplete",
        });
        return;
      }

      if (viewer.verification?.livenessStatus !== "APPROVED") {
        ack?.({
          error: "VERIFICATION_REQUIRED",
          message: "Complete AI live selfie verification before using Smart Match",
        });
        return;
      }

      const modeEnabled =
        mode === "friend"
          ? viewer.modes?.friendEnabled
          : viewer.modes?.datingEnabled;
      if (!modeEnabled) {
        ack?.({
          error: "MODE_DISABLED",
          message: `Enable ${mode} mode to discover people here`,
        });
        return;
      }

      const excludedIds = new Set<string>([
        userId,
        ...blockedIds,
        ...(parsed.data.excludeIds ?? []),
      ]);

      if (mode === "dating") {
        const [passes, matches] = await Promise.all([
          prisma.like.findMany({
            where: { fromUserId: userId, isPass: true },
            select: { toUserId: true },
          }),
          prisma.match.findMany({
            where: { OR: [{ userAId: userId }, { userBId: userId }] },
            select: { userAId: true, userBId: true },
          }),
        ]);
        for (const p of passes) excludedIds.add(p.toUserId);
        for (const m of matches) {
          excludedIds.add(m.userAId === userId ? m.userBId : m.userAId);
        }
      } else {
        const friendships = await prisma.friendship.findMany({
          where: { OR: [{ userAId: userId }, { userBId: userId }] },
          select: { userAId: true, userBId: true },
        });
        for (const f of friendships) {
          excludedIds.add(f.userAId === userId ? f.userBId : f.userAId);
        }
      }

      const ageMin = Math.max(
        18,
        parsed.data.ageMin ?? viewer.preferences?.ageMin ?? 18
      );
      const ageMax = Math.max(
        ageMin,
        parsed.data.ageMax ?? viewer.preferences?.ageMax ?? 45
      );

      const entry: LiveQueueEntry = {
        userId,
        socketId: socket.id,
        mode,
        gender: viewer.profile.gender,
        interestedIn:
          mode === "friend"
            ? viewer.preferences?.friendInterestedIn ??
              oppositeGenderPreference(viewer.profile.gender)
            : viewer.preferences?.datingInterestedIn ??
              oppositeGenderPreference(viewer.profile.gender),
        age: calculateAge(viewer.dob),
        ageMin,
        ageMax,
        displayName: viewer.profile.displayName,
        photo: extractAvatarId(viewer.photos),
        bio: viewer.profile.bio,
        city: viewer.profile.city,
        area: viewer.profile.area,
        verified: true,
        interests: viewer.interests.map((i) => i.interest),
        excludedIds,
        joinedAt: Date.now(),
      };

      liveQueue.delete(userId);
      const now = Date.now();
      let matchedPeer: LiveQueueEntry | null = null;

      for (const [candidateId, candidate] of liveQueue.entries()) {
        if (
          now - candidate.joinedAt > 60_000 ||
          !io.sockets.sockets.has(candidate.socketId)
        ) {
          liveQueue.delete(candidateId);
          continue;
        }
        if (
          canPairLiveEntries(entry, candidate) &&
          !hasLivePairCooldown(entry.userId, candidate.userId)
        ) {
          matchedPeer = candidate;
          liveQueue.delete(candidateId);
          break;
        }
      }

      if (!matchedPeer) {
        liveQueue.set(userId, entry);
        broadcastPresence();
        ack?.({ queued: true });
        return;
      }

      const [userAId, userBId] = orderedPair(entry.userId, matchedPeer.userId);
      const conversation = await findOrCreatePairConversation(prisma, {
        mode: mode === "friend" ? "FRIEND" : "DATING",
        userAId,
        userBId,
      });

      io.sockets.sockets.get(entry.socketId)?.join(`conversation:${conversation.id}`);
      io.sockets.sockets
        .get(matchedPeer.socketId)
        ?.join(`conversation:${conversation.id}`);

      const summaryForEntry = computeLiveMatchSummary(entry, matchedPeer);
      const summaryForPeer = computeLiveMatchSummary(matchedPeer, entry);

      io.to(entry.socketId).emit("smartmatch:live_matched", {
        conversationId: conversation.id,
        mode,
        pick: toPeerCard(matchedPeer, summaryForEntry),
      });
      io.to(matchedPeer.socketId).emit("smartmatch:live_matched", {
        conversationId: conversation.id,
        mode,
        pick: toPeerCard(entry, summaryForPeer),
      });
      ack?.({ paired: true, conversationId: conversation.id });
      broadcastPresence();
    });

    socket.on("smartmatch:leave", () => {
      if (liveQueue.delete(userId)) {
        broadcastPresence();
      }
    });

    socket.on("conversation:join", async (payload) => {
      if (isRateLimited(joinLimitMap, userId, 30, 60_000)) return;
      const parsed = roomSchema.safeParse(payload);
      if (!parsed.success) return;
      const member = await prisma.conversationMember.findUnique({
        where: {
          conversationId_userId: {
            conversationId: parsed.data.conversationId,
            userId,
          },
        },
      });
      if (member) {
        socket.join(`conversation:${parsed.data.conversationId}`);
      }
    });

    socket.on("typing:start", (payload) => {
      const parsed = roomSchema.safeParse(payload);
      if (!parsed.success) return;
      const room = `conversation:${parsed.data.conversationId}`;
      if (!socket.rooms.has(room)) return;
      socket.to(room).emit("typing:start", {
        conversationId: parsed.data.conversationId,
        userId,
      });
    });

    socket.on("typing:stop", (payload) => {
      const parsed = roomSchema.safeParse(payload);
      if (!parsed.success) return;
      const room = `conversation:${parsed.data.conversationId}`;
      if (!socket.rooms.has(room)) return;
      socket.to(room).emit("typing:stop", {
        conversationId: parsed.data.conversationId,
        userId,
      });
    });

    socket.on("message:send", async (payload, ack) => {
      const parsed = socketMessageSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ error: "INVALID_MESSAGE" });
        return;
      }
      if (isRateLimited(sendLimitMap, userId, 20, 10_000)) {
        ack?.({ error: "RATE_LIMITED" });
        return;
      }
      if (containsSuspiciousLink(parsed.data.body)) {
        ack?.({ error: "External links are blocked for safety" });
        return;
      }

      const { conversationId, body } = parsed.data;
      const members = await prisma.conversationMember.findMany({
        where: { conversationId },
        include: {
          user: { select: { id: true, status: true, deletedAt: true } },
        },
      });
      const selfMember = members.find((m) => m.userId === userId);
      if (!selfMember || selfMember.user.status !== "ACTIVE" || selfMember.user.deletedAt) {
        ack?.({ error: "FORBIDDEN" });
        return;
      }

      const peer = members.find((m) => m.userId !== userId);
      if (!peer || peer.user.status !== "ACTIVE" || peer.user.deletedAt) {
        ack?.({ error: "UNAVAILABLE" });
        return;
      }
      if (await isBlockedBetween(userId, peer.userId)) {
        ack?.({ error: "BLOCKED" });
        return;
      }

      const message = await prisma.message.create({
        data: { conversationId, senderId: userId, body },
      });

      io.to(`conversation:${conversationId}`).emit("message:new", message);
      if (peer) {
        io.to(`user:${peer.userId}`).emit("conversation:updated", {
          conversationId,
          lastMessage: message,
        });
        void maybeSendOfflineWakeupEmail(peer.userId, "MESSAGE").catch(() => {});
      }
      ack?.({ ok: true, message });
    });

    socket.on("disconnect", () => {
      liveQueue.delete(userId);
      removeOnlineSocket(userId, socket.id);
      broadcastPresence();
    });
  });

  return io;
}

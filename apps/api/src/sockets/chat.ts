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
import { pushMessageNotification, pushNotification } from "../utils/notify";
import {
  addOnlineSocket,
  getOnlineUserCount,
  getOnlineUserIds,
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
  interestedIn: z.array(z.string().trim().min(1).max(30)).min(1).optional(),
  excludeIds: z.array(z.string().uuid()).max(50).optional(),
});

const acceptInviteSchema = z.object({
  seekerId: z.string().uuid(),
  mode: z.enum(["friend", "dating"]),
});

const liveQueue = new Map<string, LiveQueueEntry>();
const sendLimitMap = new Map<string, number[]>();
const queueLimitMap = new Map<string, number[]>();
const joinLimitMap = new Map<string, number[]>();
const inviteCooldownMap = new Map<string, number>();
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

async function loadLiveUserProfile(userId: string) {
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
  return { viewer, blockedIds };
}

async function buildExcludedIds(
  userId: string,
  mode: "friend" | "dating",
  blockedIds: string[],
  extraIds: string[] = []
) {
  const excludedIds = new Set<string>([userId, ...blockedIds, ...extraIds]);
  if (mode === "dating") {
    const passCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [passes, matches] = await Promise.all([
      prisma.like.findMany({
        where: { fromUserId: userId, isPass: true, createdAt: { gte: passCutoff } },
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
  return excludedIds;
}

function buildLiveEntry(input: {
  viewer: NonNullable<Awaited<ReturnType<typeof loadLiveUserProfile>>["viewer"]>;
  socketId: string;
  mode: "friend" | "dating";
  ageMin?: number;
  ageMax?: number;
  interestedIn?: string[];
  excludedIds: Set<string>;
}): LiveQueueEntry {
  const { viewer, mode } = input;
  const ageMin = Math.max(18, input.ageMin ?? viewer.preferences?.ageMin ?? 18);
  const ageMax = Math.max(ageMin, input.ageMax ?? viewer.preferences?.ageMax ?? 45);
  const prefList = input.interestedIn?.length
    ? input.interestedIn
    : mode === "friend"
      ? viewer.preferences?.friendInterestedIn ??
        oppositeGenderPreference(viewer.profile!.gender)
      : viewer.preferences?.datingInterestedIn ??
        oppositeGenderPreference(viewer.profile!.gender);

  return {
    userId: viewer.id,
    socketId: input.socketId,
    mode,
    gender: viewer.profile!.gender,
    interestedIn: prefList,
    age: calculateAge(viewer.dob),
    ageMin,
    ageMax,
    displayName: viewer.profile!.displayName,
    photo: extractAvatarId(viewer.photos),
    bio: viewer.profile!.bio,
    city: viewer.profile!.city,
    area: viewer.profile!.area,
    verified: true,
    interests: viewer.interests.map((i) => i.interest),
    excludedIds: input.excludedIds,
    joinedAt: Date.now(),
  };
}

async function pairLiveEntries(
  io: SocketServer,
  first: LiveQueueEntry,
  second: LiveQueueEntry
) {
  const [userAId, userBId] = orderedPair(first.userId, second.userId);
  const conversation = await findOrCreatePairConversation(prisma, {
    mode: first.mode === "friend" ? "FRIEND" : "DATING",
    userAId,
    userBId,
  });

  io.sockets.sockets.get(first.socketId)?.join(`conversation:${conversation.id}`);
  io.sockets.sockets.get(second.socketId)?.join(`conversation:${conversation.id}`);

  const summaryForFirst = computeLiveMatchSummary(first, second);
  const summaryForSecond = computeLiveMatchSummary(second, first);

  io.to(`user:${first.userId}`).emit("smartmatch:live_matched", {
    conversationId: conversation.id,
    mode: first.mode,
    pick: toPeerCard(second, summaryForFirst),
  });
  io.to(`user:${second.userId}`).emit("smartmatch:live_matched", {
    conversationId: conversation.id,
    mode: first.mode,
    pick: toPeerCard(first, summaryForSecond),
  });

  const modeLabel = first.mode === "dating" ? "Find a Date" : "Make Friends";
  void pushNotification(io, {
    userId: first.userId,
    type: "NEW_MATCH",
    title: "Live match found!",
    body: `You were matched with ${second.displayName} in ${modeLabel}.`,
  }).catch(() => {});
  void pushNotification(io, {
    userId: second.userId,
    type: "NEW_MATCH",
    title: "Live match found!",
    body: `You were matched with ${first.displayName} in ${modeLabel}.`,
  }).catch(() => {});

  return conversation.id;
}

async function broadcastLiveInvites(io: SocketServer, seeker: LiveQueueEntry) {
  const now = Date.now();
  if (inviteCooldownMap.size > 1000) {
    for (const [k, exp] of inviteCooldownMap.entries()) {
      if (exp <= now) inviteCooldownMap.delete(k);
    }
  }

  const candidateIds = getOnlineUserIds()
    .filter((uid) => {
      if (uid === seeker.userId) return false;
      if (liveQueue.has(uid)) return false;
      if (seeker.excludedIds.has(uid)) return false;
      if (hasLivePairCooldown(seeker.userId, uid)) return false;
      const exp = inviteCooldownMap.get(`${seeker.userId}:${uid}`);
      return !exp || exp <= now;
    })
    .slice(0, 25);

  if (candidateIds.length === 0) return;

  const candidates = await prisma.user.findMany({
    where: {
      id: { in: candidateIds },
      status: "ACTIVE",
      deletedAt: null,
      isAdultVerified: true,
      verification: { livenessStatus: "APPROVED" },
      profile: { isPaused: false, isHidden: false },
      modes:
        seeker.mode === "friend"
          ? { friendEnabled: true }
          : { datingEnabled: true },
    },
    include: {
      profile: true,
      preferences: true,
      photos: { take: 1, orderBy: { position: "asc" } },
      interests: { include: { interest: true } },
    },
  });

  let sentCount = 0;
  for (const candidate of candidates) {
    if (sentCount >= 5) break;
    if (!candidate.profile) continue;
    const blocked = await isBlockedBetween(seeker.userId, candidate.id);
    if (blocked) continue;
    const candidateExcluded = await buildExcludedIds(
      candidate.id,
      seeker.mode,
      []
    );
    const candidateEntry = buildLiveEntry({
      viewer: {
        ...candidate,
        modes: null,
        verification: { livenessStatus: "APPROVED", phoneVerified: false },
      },
      socketId: "",
      mode: seeker.mode,
      excludedIds: candidateExcluded,
    });
    if (!canPairLiveEntries(seeker, candidateEntry)) continue;
    inviteCooldownMap.set(`${seeker.userId}:${candidate.id}`, now + 90_000);
    const summary = computeLiveMatchSummary(candidateEntry, seeker);
    io.to(`user:${candidate.id}`).emit("smartmatch:invite", {
      seekerId: seeker.userId,
      mode: seeker.mode,
      pick: toPeerCard(seeker, summary),
      expiresAt: now + 22_000,
    });
    void pushNotification(io, {
      userId: candidate.id,
      type: "LIVE_INVITE",
      title: `${seeker.displayName} wants to chat live!`,
      body:
        seeker.mode === "dating"
          ? "Live invite in Find a Date. Open Frienly now."
          : "Live invite in Make Friends. Open Frienly now.",
    }).catch(() => {});
    sentCount++;
  }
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
      socket.data.sessionExpiresAt = session.expiresAt.getTime();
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
    function isSessionActive() {
      const expiresAt = Number(socket.data.sessionExpiresAt ?? 0);
      if (Date.now() >= expiresAt) {
        socket.disconnect(true);
        return false;
      }
      return true;
    }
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
      if (!isSessionActive()) {
        ack?.({ error: "SESSION_INVALID", message: "Session expired. Please sign in again." });
        return;
      }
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
      const { viewer, blockedIds } = await loadLiveUserProfile(userId);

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

      const excludedIds = await buildExcludedIds(
        userId,
        mode,
        blockedIds,
        parsed.data.excludeIds ?? []
      );
      const entry = buildLiveEntry({
        viewer,
        socketId: socket.id,
        mode,
        ageMin: parsed.data.ageMin,
        ageMax: parsed.data.ageMax,
        interestedIn: parsed.data.interestedIn,
        excludedIds,
      });

      liveQueue.delete(userId);
      const now = Date.now();
      let matchedPeer: LiveQueueEntry | null = null;

      for (const [candidateId, candidate] of liveQueue.entries()) {
        if (
          now - candidate.joinedAt > 120_000 ||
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
        void broadcastLiveInvites(io, entry).catch(() => {});
        return;
      }

      const conversationId = await pairLiveEntries(io, entry, matchedPeer);
      ack?.({ paired: true, conversationId });
      broadcastPresence();
    });

    socket.on("smartmatch:accept_invite", async (payload, ack) => {
      if (!isSessionActive()) {
        ack?.({ error: "SESSION_INVALID", message: "Session expired. Please sign in again." });
        return;
      }
      if (isRateLimited(queueLimitMap, userId, 12, 60_000)) {
        ack?.({ error: "RATE_LIMITED", message: "Too many invite attempts. Wait a moment." });
        return;
      }
      const parsed = acceptInviteSchema.safeParse(payload);
      if (!parsed.success) {
        ack?.({ error: "INVALID_REQUEST" });
        return;
      }
      const { seekerId, mode } = parsed.data;
      const seeker = liveQueue.get(seekerId);
      if (
        !seeker ||
        seeker.mode !== mode ||
        !io.sockets.sockets.has(seeker.socketId)
      ) {
        if (seeker) {
          liveQueue.delete(seekerId);
          broadcastPresence();
        }
        ack?.({
          error: "EXPIRED",
          message: "They already matched or left live search.",
        });
        return;
      }

      const { viewer, blockedIds } = await loadLiveUserProfile(userId);
      if (
        !viewer ||
        !viewer.profile ||
        viewer.profile.isPaused ||
        viewer.profile.isHidden ||
        viewer.verification?.livenessStatus !== "APPROVED"
      ) {
        ack?.({
          error: "PROFILE_UNAVAILABLE",
          message: "Complete verification and keep profile active to join",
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
          message: `Enable ${mode} mode to accept this invite`,
        });
        return;
      }

      const excludedIds = await buildExcludedIds(userId, mode, blockedIds);
      const acceptor = buildLiveEntry({
        viewer,
        socketId: socket.id,
        mode,
        excludedIds,
      });

      if (
        !canPairLiveEntries(seeker, acceptor) ||
        hasLivePairCooldown(seeker.userId, acceptor.userId)
      ) {
        ack?.({
          error: "PREFERENCE_MISMATCH",
          message: "This invite no longer matches your current preferences.",
        });
        return;
      }

      liveQueue.delete(seekerId);
      liveQueue.delete(userId);
      const conversationId = await pairLiveEntries(io, seeker, acceptor);
      ack?.({ paired: true, conversationId });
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
      if (!isSessionActive()) {
        ack?.({ error: "SESSION_INVALID" });
        return;
      }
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
          user: {
            select: {
              id: true,
              status: true,
              deletedAt: true,
              profile: { select: { displayName: true } },
            },
          },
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
        const senderName = selfMember.user.profile?.displayName ?? "Someone";
        void pushMessageNotification(io, {
          userId: peer.userId,
          senderName,
          body,
          conversationId,
        }).catch(() => {});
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

import { Router } from "express";
import type { Server as SocketServer } from "socket.io";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { extractAvatarId } from "../../utils/avatars";
import { calculateAge } from "../../utils/crypto";
import {
  findOrCreatePairConversation,
  isBlockedBetween,
  orderedPair,
} from "../../utils/domain";
import { AppError } from "../../utils/errors";
import { maybeSendOfflineWakeupEmail } from "../../utils/mailer";
import { pushNotification } from "../../utils/notify";
import { isUserOnline } from "../../utils/presence";
import { sendWebPushToUser } from "../../utils/web-push";

export function createDatingRouter(getIo: () => SocketServer | null = () => null) {
  const datingRouter = Router();

  datingRouter.use(requireAuth);

const likeSchema = z.object({
  toUserId: z.string().uuid(),
  isPass: z.boolean().default(false),
});

datingRouter.post(
  "/likes",
  validateBody(likeSchema),
  async (req: AuthenticatedRequest, res) => {
    const fromUserId = req.auth!.userId;
    const { toUserId, isPass } = req.body;

    if (fromUserId === toUserId) {
      throw new AppError(400, "INVALID_TARGET", "Cannot like yourself");
    }

    if (await isBlockedBetween(fromUserId, toUserId)) {
      throw new AppError(403, "BLOCKED", "User is unavailable");
    }

    const [sender, target] = await Promise.all([
      prisma.user.findUnique({
        where: { id: fromUserId },
        select: {
          status: true,
          deletedAt: true,
          profile: { select: { displayName: true } },
          verification: { select: { livenessStatus: true } },
        },
      }),
      prisma.user.findUnique({
        where: { id: toUserId },
        include: {
          modes: true,
          profile: { select: { displayName: true, isPaused: true, isHidden: true } },
          verification: { select: { livenessStatus: true } },
        },
      }),
    ]);

    if (
      !sender ||
      sender.deletedAt ||
      sender.status !== "ACTIVE" ||
      sender.verification?.livenessStatus !== "APPROVED"
    ) {
      throw new AppError(
        403,
        "VERIFICATION_REQUIRED",
        "Complete AI live selfie verification before using Dating Mode"
      );
    }

    if (
      !target ||
      target.deletedAt ||
      target.status !== "ACTIVE" ||
      !target.modes?.datingEnabled ||
      target.profile?.isPaused ||
      target.profile?.isHidden ||
      target.verification?.livenessStatus !== "APPROVED"
    ) {
      throw new AppError(404, "TARGET_UNAVAILABLE", "Dating mode not available");
    }

    await prisma.like.upsert({
      where: { fromUserId_toUserId: { fromUserId, toUserId } },
      update: { isPass, createdAt: new Date() },
      create: { fromUserId, toUserId, isPass },
    });

    if (isPass) {
      res.json({ matched: false, passed: true });
      return;
    }

    const reciprocal = await prisma.like.findUnique({
      where: {
        fromUserId_toUserId: { fromUserId: toUserId, toUserId: fromUserId },
      },
    });

    if (!reciprocal || reciprocal.isPass) {
      await pushNotification(getIo(), {
        userId: toUserId,
        type: "LIKE_RECEIVED",
        title: "New Like in Dating Mode",
        body: "Someone liked your profile in Dating Mode. Open Discover or Matches to check!",
      });
      void maybeSendOfflineWakeupEmail(toUserId, "DATING_LIKE").catch(() => {});
      res.json({ matched: false });
      return;
    }

    const [userAId, userBId] = orderedPair(fromUserId, toUserId);

    const outcome = await prisma.$transaction(async (tx) => {
      const match = await tx.match.upsert({
        where: { userAId_userBId: { userAId, userBId } },
        update: {},
        create: { userAId, userBId },
      });

      const conversation = await findOrCreatePairConversation(tx, {
        mode: "DATING",
        userAId,
        userBId,
        matchId: match.id,
      });

      const senderName = sender.profile?.displayName ?? "Someone";
      const targetName = target.profile?.displayName ?? "Someone";
      const [senderNotice, targetNotice] = await Promise.all([
        tx.notification.create({
          data: {
            userId: fromUserId,
            type: "NEW_MATCH",
            title: "It's a Match!",
            body: `You matched with ${targetName} in Dating Mode.`,
          },
        }),
        tx.notification.create({
          data: {
            userId: toUserId,
            type: "NEW_MATCH",
            title: "It's a Match!",
            body: `You matched with ${senderName} in Dating Mode.`,
          },
        }),
      ]);

      return {
        match,
        conversationId: conversation.id,
        senderNotice,
        targetNotice,
      };
    }, { timeout: 20000, maxWait: 10000 });

    const io = getIo();
    io?.to(`user:${fromUserId}`).emit("notification:new", outcome.senderNotice);
    io?.to(`user:${toUserId}`).emit("notification:new", outcome.targetNotice);
    void sendWebPushToUser(toUserId, {
      title: outcome.targetNotice.title,
      body: outcome.targetNotice.body,
      type: outcome.targetNotice.type,
      url: `/chats?thread=${outcome.conversationId}`,
      tag: `frienly-match-${outcome.targetNotice.id}`,
    }).catch(() => {});

    void maybeSendOfflineWakeupEmail(toUserId, "DATING_MATCH").catch(() => {});

    if (isUserOnline(toUserId)) {
      io?.to(`user:${toUserId}`).emit("match:direct_open", {
        conversationId: outcome.conversationId,
        mode: "dating",
      });
    }

    res.status(201).json({
      matched: true,
      matchId: outcome.match.id,
      conversationId: outcome.conversationId,
    });
  }
);

datingRouter.get("/matches", async (req: AuthenticatedRequest, res) => {
  const userId = req.auth!.userId;
  const rows = await prisma.match.findMany({
    where: { OR: [{ userAId: userId }, { userBId: userId }] },
    include: {
      userA: {
        select: {
          id: true,
          dob: true,
          status: true,
          deletedAt: true,
          profile: true,
          photos: { take: 1, orderBy: { position: "asc" } },
          interests: { include: { interest: true } },
          verification: { select: { livenessStatus: true, phoneVerified: true } },
        },
      },
      userB: {
        select: {
          id: true,
          dob: true,
          status: true,
          deletedAt: true,
          profile: true,
          photos: { take: 1, orderBy: { position: "asc" } },
          interests: { include: { interest: true } },
          verification: { select: { livenessStatus: true, phoneVerified: true } },
        },
      },
      conversation: { select: { id: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const matches = rows
    .filter((row) => {
      const peer = row.userAId === userId ? row.userB : row.userA;
      return peer.status === "ACTIVE" && !peer.deletedAt;
    })
    .map((row) => {
    const peer = row.userAId === userId ? row.userB : row.userA;
    return {
      matchId: row.id,
      conversationId: row.conversation?.id ?? null,
      user: {
        id: peer.id,
        age: calculateAge(peer.dob),
        profile: peer.profile,
        photos: [],
        interests: peer.interests.map((i) => i.interest),
        verified:
          peer.verification?.livenessStatus === "APPROVED" ||
          Boolean(peer.verification?.phoneVerified),
      },
      createdAt: row.createdAt,
    };
  });

  res.json({ matches });
});

datingRouter.get("/overview", async (req: AuthenticatedRequest, res) => {
  const userId = req.auth!.userId;
  const [friendRows, incomingReqs, matchRows] = await Promise.all([
    prisma.friendship.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      include: {
        userA: {
          select: {
            id: true,
            dob: true,
            status: true,
            deletedAt: true,
            profile: true,
            photos: { take: 1, orderBy: { position: "asc" } },
            interests: { include: { interest: true } },
            verification: { select: { livenessStatus: true, phoneVerified: true } },
          },
        },
        userB: {
          select: {
            id: true,
            dob: true,
            status: true,
            deletedAt: true,
            profile: true,
            photos: { take: 1, orderBy: { position: "asc" } },
            interests: { include: { interest: true } },
            verification: { select: { livenessStatus: true, phoneVerified: true } },
          },
        },
        conversation: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.friendRequest.findMany({
      where: { receiverId: userId, status: "PENDING" },
      include: {
        sender: {
          select: {
            id: true,
            status: true,
            deletedAt: true,
            profile: { select: { displayName: true, area: true, city: true } },
            photos: { take: 1, orderBy: { position: "asc" } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.match.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      include: {
        userA: {
          select: {
            id: true,
            dob: true,
            status: true,
            deletedAt: true,
            profile: true,
            photos: { take: 1, orderBy: { position: "asc" } },
            interests: { include: { interest: true } },
            verification: { select: { livenessStatus: true, phoneVerified: true } },
          },
        },
        userB: {
          select: {
            id: true,
            dob: true,
            status: true,
            deletedAt: true,
            profile: true,
            photos: { take: 1, orderBy: { position: "asc" } },
            interests: { include: { interest: true } },
            verification: { select: { livenessStatus: true, phoneVerified: true } },
          },
        },
        conversation: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const mapPeer = (peer: (typeof friendRows)[number]["userA"]) => ({
    id: peer.id,
    age: calculateAge(peer.dob),
    profile: peer.profile,
    avatarId: extractAvatarId(peer.photos),
    photos: [],
    interests: peer.interests.map((i) => i.interest),
    verified:
      peer.verification?.livenessStatus === "APPROVED" ||
      Boolean(peer.verification?.phoneVerified),
  });

  res.json({
    friends: friendRows
      .filter((row) => {
        const peer = row.userAId === userId ? row.userB : row.userA;
        return peer.status === "ACTIVE" && !peer.deletedAt;
      })
      .map((row) => ({
        friendshipId: row.id,
        conversationId: row.conversation?.id ?? null,
        user: mapPeer(row.userAId === userId ? row.userB : row.userA),
        createdAt: row.createdAt,
      })),
    incoming: incomingReqs
      .filter((r) => r.sender.status === "ACTIVE" && !r.sender.deletedAt)
      .map((r) => ({
        ...r,
        sender: {
          ...r.sender,
          avatarId: extractAvatarId(r.sender.photos),
          photos: [],
        },
      })),
    matches: matchRows
      .filter((row) => {
        const peer = row.userAId === userId ? row.userB : row.userA;
        return peer.status === "ACTIVE" && !peer.deletedAt;
      })
      .map((row) => ({
        matchId: row.id,
        conversationId: row.conversation?.id ?? null,
        user: mapPeer(row.userAId === userId ? row.userB : row.userA),
        createdAt: row.createdAt,
      })),
  });
});

datingRouter.delete("/matches/:matchId", async (req: AuthenticatedRequest, res) => {
  const matchId = z.string().uuid().parse(req.params.matchId);
  const userId = req.auth!.userId;
  const existing = await prisma.match.findFirst({
    where: {
      id: matchId,
      OR: [{ userAId: userId }, { userBId: userId }],
    },
    select: { id: true, userAId: true, userBId: true },
  });
  if (existing) {
    await prisma.$transaction([
      prisma.like.deleteMany({
        where: {
          isPass: false,
          OR: [
            { fromUserId: existing.userAId, toUserId: existing.userBId },
            { fromUserId: existing.userBId, toUserId: existing.userAId },
          ],
        },
      }),
      prisma.match.delete({ where: { id: existing.id } }),
    ]);
  }
  res.json({ unmatched: true });
});

  return datingRouter;
}

export const datingRouter = createDatingRouter();

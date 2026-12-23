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

export function createFriendsRouter(getIo: () => SocketServer | null = () => null) {
  const friendsRouter = Router();

  friendsRouter.use(requireAuth);

const createRequestSchema = z.object({
  receiverId: z.string().uuid(),
});

const respondRequestSchema = z.object({
  action: z.enum(["ACCEPT", "REJECT"]),
});

friendsRouter.post(
  "/requests",
  validateBody(createRequestSchema),
  async (req: AuthenticatedRequest, res) => {
    const senderId = req.auth!.userId;
    const { receiverId } = req.body;

    if (senderId === receiverId) {
      throw new AppError(400, "INVALID_TARGET", "Cannot connect with yourself");
    }

    if (await isBlockedBetween(senderId, receiverId)) {
      throw new AppError(403, "BLOCKED", "User is unavailable");
    }

    const [sender, receiver] = await Promise.all([
      prisma.user.findUnique({
        where: { id: senderId },
        select: {
          status: true,
          deletedAt: true,
          profile: { select: { displayName: true } },
          verification: { select: { livenessStatus: true } },
        },
      }),
      prisma.user.findUnique({
        where: { id: receiverId },
        include: {
          modes: true,
          profile: { select: { isPaused: true, isHidden: true } },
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
        "Complete AI live selfie verification before sending requests"
      );
    }

    if (
      !receiver ||
      receiver.deletedAt ||
      receiver.status !== "ACTIVE" ||
      !receiver.modes?.friendEnabled ||
      receiver.profile?.isPaused ||
      receiver.profile?.isHidden ||
      receiver.verification?.livenessStatus !== "APPROVED"
    ) {
      throw new AppError(404, "TARGET_UNAVAILABLE", "Friend mode not available");
    }

    const [userAId, userBId] = orderedPair(senderId, receiverId);
    const alreadyFriends = await prisma.friendship.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
    });
    if (alreadyFriends) {
      throw new AppError(409, "ALREADY_FRIENDS", "Already connected");
    }

    const existingRequest = await prisma.friendRequest.findUnique({
      where: { senderId_receiverId: { senderId, receiverId } },
      select: { status: true, updatedAt: true },
    });
    const rejectCooldownMs = 30 * 24 * 60 * 60 * 1000;
    if (
      existingRequest?.status === "REJECTED" &&
      Date.now() - existingRequest.updatedAt.getTime() < rejectCooldownMs
    ) {
      throw new AppError(
        403,
        "REQUEST_COOLDOWN",
        "You cannot re-send this friend request right now"
      );
    }

    const request = await prisma.friendRequest.upsert({
      where: { senderId_receiverId: { senderId, receiverId } },
      update: { status: "PENDING" },
      create: { senderId, receiverId },
    });

    const senderName = sender.profile?.displayName ?? "Someone";
    await pushNotification(getIo(), {
      userId: receiverId,
      type: "FRIEND_REQUEST",
      title: "New friend request",
      body: `${senderName} wants to connect in Friend Mode.`,
    });
    void maybeSendOfflineWakeupEmail(receiverId, "FRIEND_REQUEST").catch(() => {});

    res.status(201).json({ request });
  }
);

friendsRouter.get("/requests", async (req: AuthenticatedRequest, res) => {
  const userId = req.auth!.userId;
  const [incoming, outgoing] = await Promise.all([
    prisma.friendRequest.findMany({
      where: { receiverId: userId, status: "PENDING" },
      include: {
        sender: {
          select: {
            id: true,
            profile: { select: { displayName: true, area: true, city: true } },
            photos: { take: 1, orderBy: { position: "asc" } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.friendRequest.findMany({
      where: { senderId: userId, status: "PENDING" },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  res.json({ incoming, outgoing });
});

friendsRouter.patch(
  "/requests/:id",
  validateBody(respondRequestSchema),
  async (req: AuthenticatedRequest, res) => {
    const requestId = z.string().uuid().parse(req.params.id);
    const userId = req.auth!.userId;

    const existing = await prisma.friendRequest.findUnique({
      where: { id: requestId },
      include: {
        receiver: { select: { profile: { select: { displayName: true } } } },
      },
    });
    if (!existing || existing.receiverId !== userId) {
      throw new AppError(404, "REQUEST_NOT_FOUND", "Friend request not found");
    }
    if (existing.status !== "PENDING") {
      throw new AppError(409, "ALREADY_HANDLED", "Request already processed");
    }

    if (req.body.action === "REJECT") {
      const updated = await prisma.friendRequest.update({
        where: { id: requestId },
        data: { status: "REJECTED" },
      });
      res.json({ request: updated });
      return;
    }

    const [userAId, userBId] = orderedPair(existing.senderId, existing.receiverId);

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.friendRequest.update({
        where: { id: requestId },
        data: { status: "ACCEPTED" },
      });

      const friendship = await tx.friendship.upsert({
        where: { userAId_userBId: { userAId, userBId } },
        update: {},
        create: { userAId, userBId },
      });

      const conversation = await findOrCreatePairConversation(tx, {
        mode: "FRIEND",
        userAId,
        userBId,
        friendshipId: friendship.id,
      });

      const receiverName = existing.receiver.profile?.displayName ?? "Someone";
      const notification = await tx.notification.create({
        data: {
          userId: existing.senderId,
          type: "FRIEND_ACCEPTED",
          title: "Friend request accepted",
          body: `${receiverName} accepted your friend request. Say hello!`,
        },
      });

      return { request: updated, friendship, conversationId: conversation.id, notification };
    }, { timeout: 20000, maxWait: 10000 });

    getIo()?.to(`user:${existing.senderId}`).emit("notification:new", result.notification);
    void sendWebPushToUser(existing.senderId, {
      title: result.notification.title,
      body: result.notification.body,
      type: result.notification.type,
      url: `/chats?thread=${result.conversationId}`,
      tag: `frienly-accept-${result.notification.id}`,
    }).catch(() => {});

    if (isUserOnline(existing.senderId)) {
      getIo()?.to(`user:${existing.senderId}`).emit("match:direct_open", {
        conversationId: result.conversationId,
        mode: "friend",
      });
    }

    res.json({
      request: result.request,
      friendship: result.friendship,
      conversationId: result.conversationId,
    });
  }
);

friendsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const userId = req.auth!.userId;
  const rows = await prisma.friendship.findMany({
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

  const friends = rows
    .filter((row) => {
      const peer = row.userAId === userId ? row.userB : row.userA;
      return peer.status === "ACTIVE" && !peer.deletedAt;
    })
    .map((row) => {
    const peer = row.userAId === userId ? row.userB : row.userA;
    return {
      friendshipId: row.id,
      conversationId: row.conversation?.id ?? null,
      user: {
        id: peer.id,
        age: calculateAge(peer.dob),
        profile: peer.profile,
        avatarId: extractAvatarId(peer.photos),
        photos: [],
        interests: peer.interests.map((i) => i.interest),
        verified:
          peer.verification?.livenessStatus === "APPROVED" ||
          Boolean(peer.verification?.phoneVerified),
      },
      createdAt: row.createdAt,
    };
  });

  res.json({ friends });
});

friendsRouter.delete("/:friendshipId", async (req: AuthenticatedRequest, res) => {
  const friendshipId = z.string().uuid().parse(req.params.friendshipId);
  const userId = req.auth!.userId;
  const existing = await prisma.friendship.findFirst({
    where: {
      id: friendshipId,
      OR: [{ userAId: userId }, { userBId: userId }],
    },
    select: { id: true, userAId: true, userBId: true },
  });
  if (existing) {
    await prisma.$transaction([
      prisma.friendRequest.deleteMany({
        where: {
          status: "ACCEPTED",
          OR: [
            { senderId: existing.userAId, receiverId: existing.userBId },
            { senderId: existing.userBId, receiverId: existing.userAId },
          ],
        },
      }),
      prisma.friendship.delete({ where: { id: existing.id } }),
    ]);
  }
  res.json({ disconnected: true });
});

  return friendsRouter;
}

export const friendsRouter = createFriendsRouter();

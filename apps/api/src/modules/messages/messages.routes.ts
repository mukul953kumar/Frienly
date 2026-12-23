import { Router } from "express";
import type { Server as SocketServer } from "socket.io";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { extractAvatarId } from "../../utils/avatars";
import {
  addLivePairCooldown,
  getBlockedUserIds,
  isBlockedBetween,
  orderedPair,
} from "../../utils/domain";
import { AppError } from "../../utils/errors";
import { maybeSendOfflineWakeupEmail } from "../../utils/mailer";
import { pushMessageNotification, pushNotification } from "../../utils/notify";
import { containsSuspiciousLink } from "../../utils/safety-checks";

const sendMessageSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

const connectionActionSchema = z.object({
  action: z.enum(["SEND", "ACCEPT", "DECLINE"]),
});

async function getConversationConnectionState(
  conversation: {
    mode: "FRIEND" | "DATING";
    friendshipId: string | null;
    matchId: string | null;
  },
  userId: string,
  peerId: string
) {
  const [userAId, userBId] = orderedPair(userId, peerId);

  if (conversation.mode === "FRIEND") {
    if (conversation.friendshipId) {
      return { status: "CONNECTED" as const };
    }
    const existingFriend = await prisma.friendship.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
      select: { id: true },
    });
    if (existingFriend) {
      return { status: "CONNECTED" as const };
    }

    const req = await prisma.friendRequest.findFirst({
      where: {
        status: "PENDING",
        OR: [
          { senderId: userId, receiverId: peerId },
          { senderId: peerId, receiverId: userId },
        ],
      },
      select: { id: true, senderId: true },
    });
    if (!req) return { status: "NONE" as const };
    return req.senderId === userId
      ? { status: "REQUEST_SENT" as const }
      : { status: "REQUEST_RECEIVED" as const, requestId: req.id };
  }

  if (conversation.matchId) {
    return { status: "CONNECTED" as const };
  }
  const existingMatch = await prisma.match.findUnique({
    where: { userAId_userBId: { userAId, userBId } },
    select: { id: true },
  });
  if (existingMatch) {
    return { status: "CONNECTED" as const };
  }

  const [myLike, peerLike] = await Promise.all([
    prisma.like.findUnique({
      where: { fromUserId_toUserId: { fromUserId: userId, toUserId: peerId } },
      select: { isPass: true },
    }),
    prisma.like.findUnique({
      where: { fromUserId_toUserId: { fromUserId: peerId, toUserId: userId } },
      select: { isPass: true },
    }),
  ]);

  if (peerLike && !peerLike.isPass) {
    return { status: "REQUEST_RECEIVED" as const };
  }
  if (myLike && !myLike.isPass) {
    return { status: "REQUEST_SENT" as const };
  }
  return { status: "NONE" as const };
}

export function createMessagesRouter(getIo: () => SocketServer | null) {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.userId;
    const blockedIds = await getBlockedUserIds(userId);

    const memberships = await prisma.conversationMember.findMany({
      where: {
        userId,
        conversation: {
          OR: [{ friendshipId: { not: null } }, { matchId: { not: null } }],
        },
      },
      include: {
        conversation: {
          include: {
            members: {
              where: { userId: { not: userId } },
              include: {
                user: {
                  select: {
                    id: true,
                    status: true,
                    deletedAt: true,
                    profile: { select: { displayName: true, area: true } },
                    photos: { take: 1, orderBy: { position: "asc" } },
                    verification: {
                      select: { livenessStatus: true, phoneVerified: true },
                    },
                  },
                },
              },
            },
            messages: {
              take: 1,
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
      orderBy: { joinedAt: "desc" },
    });

    const activeMemberships = memberships.filter((m) => {
      const peer = m.conversation.members[0]?.user;
      return (
        peer &&
        !blockedIds.includes(peer.id) &&
        peer.status === "ACTIVE" &&
        !peer.deletedAt
      );
    });

    const convoIds = activeMemberships.map((m) => m.conversationId);
    const unreadRows =
      convoIds.length > 0
        ? await prisma.message.groupBy({
            by: ["conversationId"],
            where: {
              conversationId: { in: convoIds },
              senderId: { not: userId },
              readAt: null,
            },
            _count: { _all: true },
          })
        : [];
    const unreadMap = new Map(
      unreadRows.map((row) => [row.conversationId, row._count._all])
    );

    const conversations = activeMemberships.map((m) => {
      const peerUser = m.conversation.members[0]?.user;
      return {
        id: m.conversation.id,
        mode: m.conversation.mode,
        isConnected: Boolean(
          m.conversation.friendshipId || m.conversation.matchId
        ),
        peer: peerUser
          ? {
              ...peerUser,
              avatarId: extractAvatarId(peerUser.photos),
              photos: [],
            }
          : peerUser,
        lastMessage: m.conversation.messages[0] ?? null,
        unreadCount: unreadMap.get(m.conversationId) ?? 0,
      };
    });

    res.json({ conversations });
  });

  router.get("/:id/messages", async (req: AuthenticatedRequest, res) => {
    const conversationId = z.string().uuid().parse(req.params.id);
    const userId = req.auth!.userId;
    const cursor = z.string().uuid().optional().parse(req.query.cursor);
    const limit = z.coerce
      .number()
      .int()
      .min(1)
      .max(60)
      .default(30)
      .parse(req.query.limit);

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                status: true,
                deletedAt: true,
                profile: { select: { displayName: true, area: true } },
                photos: { take: 1, orderBy: { position: "asc" } },
                interests: { include: { interest: true } },
                verification: {
                  select: { livenessStatus: true, phoneVerified: true },
                },
              },
            },
          },
        },
      },
    });
    if (
      !conversation ||
      !conversation.members.some((m) => m.userId === userId)
    ) {
      throw new AppError(403, "FORBIDDEN", "Not a conversation participant");
    }

    const selfMember = conversation.members.find((m) => m.userId === userId);
    const peerMember = conversation.members.find((m) => m.userId !== userId);
    const peerId = peerMember?.userId;
    const peerUser = peerMember?.user;
    if (peerId && (await isBlockedBetween(userId, peerId))) {
      throw new AppError(403, "BLOCKED", "Conversation is unavailable");
    }
    if (peerUser && (peerUser.status !== "ACTIVE" || peerUser.deletedAt)) {
      throw new AppError(404, "UNAVAILABLE", "Conversation is unavailable");
    }
    const selfSlugs = new Set(
      selfMember?.user.interests.map((i) => i.interest.slug) ?? []
    );
    const sharedInterests =
      peerUser?.interests
        .filter((i) => selfSlugs.has(i.interest.slug))
        .map((i) => `${i.interest.emoji} ${i.interest.label}`.trim()) ?? [];

    const [messages, connection] = await Promise.all([
      prisma.message.findMany({
        where: { conversationId },
        take: limit,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        orderBy: { createdAt: "desc" },
      }),
      peerId
        ? getConversationConnectionState(conversation, userId, peerId)
        : Promise.resolve({ status: "NONE" as const }),
    ]);

    res.json({
      conversation: {
        id: conversation.id,
        mode: conversation.mode,
        isConnected: Boolean(
          conversation.friendshipId || conversation.matchId
        ),
        sharedInterests,
        peer: peerUser
          ? {
              id: peerUser.id,
              status: peerUser.status,
              deletedAt: peerUser.deletedAt,
              profile: peerUser.profile,
              avatarId: extractAvatarId(peerUser.photos),
              photos: [],
              verification: peerUser.verification,
            }
          : null,
        lastMessage: null,
        unreadCount: 0,
      },
      messages: messages.reverse(),
      connection,
      nextCursor: messages.length === limit ? messages[0]?.id ?? null : null,
    });
  });

  router.post("/:id/end", async (req: AuthenticatedRequest, res) => {
    const conversationId = z.string().uuid().parse(req.params.id);
    const userId = req.auth!.userId;

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { members: { select: { userId: true } } },
    });

    if (!conversation) {
      res.json({ ended: true });
      return;
    }

    if (!conversation.members.some((m) => m.userId === userId)) {
      throw new AppError(403, "FORBIDDEN", "Not a conversation participant");
    }

    if (conversation.friendshipId || conversation.matchId) {
      throw new AppError(
        409,
        "ALREADY_CONNECTED",
        "Connection already accepted and saved"
      );
    }

    const peerId = conversation.members.find((m) => m.userId !== userId)?.userId;

    await prisma.$transaction(
      async (tx) => {
        if (peerId) {
          if (conversation.mode === "FRIEND") {
            await tx.friendRequest.deleteMany({
              where: {
                status: "PENDING",
                OR: [
                  { senderId: userId, receiverId: peerId },
                  { senderId: peerId, receiverId: userId },
                ],
              },
            });
          } else {
            await tx.like.deleteMany({
              where: {
                isPass: false,
                OR: [
                  { fromUserId: userId, toUserId: peerId },
                  { fromUserId: peerId, toUserId: userId },
                ],
              },
            });
          }
        }
        await tx.conversation.delete({ where: { id: conversationId } });
      },
      { timeout: 20000, maxWait: 10000 }
    );

    if (peerId) {
      addLivePairCooldown(userId, peerId);
    }

    const io = getIo();
    if (io) {
      io.to(`conversation:${conversationId}`).emit("chat:ended", {
        conversationId,
        endedBy: userId,
      });
      if (peerId) {
        io.to(`user:${peerId}`).emit("chat:ended", {
          conversationId,
          endedBy: userId,
        });
      }
    }

    res.json({ ended: true });
  });

  router.post(
    "/:id/request",
    validateBody(connectionActionSchema),
    async (req: AuthenticatedRequest, res) => {
      const conversationId = z.string().uuid().parse(req.params.id);
      const userId = req.auth!.userId;
      const { action } = req.body as { action: "SEND" | "ACCEPT" | "DECLINE" };

      const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
        include: { members: { select: { userId: true } } },
      });
      if (
        !conversation ||
        !conversation.members.some((m) => m.userId === userId)
      ) {
        throw new AppError(403, "FORBIDDEN", "Not a conversation participant");
      }

      const peerId = conversation.members.find((m) => m.userId !== userId)?.userId;
      if (!peerId) {
        throw new AppError(400, "INVALID_CONVERSATION", "Missing peer");
      }
      if (await isBlockedBetween(userId, peerId)) {
        throw new AppError(403, "BLOCKED", "User is unavailable");
      }

      const [userAId, userBId] = orderedPair(userId, peerId);
      const actor = await prisma.user.findUnique({
        where: { id: userId },
        select: { profile: { select: { displayName: true } } },
      });
      const actorName = actor?.profile?.displayName ?? "Someone";

      if (conversation.mode === "FRIEND") {
        if (action === "SEND") {
          const reversePending = await prisma.friendRequest.findUnique({
            where: { senderId_receiverId: { senderId: peerId, receiverId: userId } },
          });
          if (reversePending?.status === "PENDING") {
            await prisma.$transaction(
              async (tx) => {
                await tx.friendRequest.update({
                  where: { id: reversePending.id },
                  data: { status: "ACCEPTED" },
                });
                const friendship = await tx.friendship.upsert({
                  where: { userAId_userBId: { userAId, userBId } },
                  update: {},
                  create: { userAId, userBId },
                });
                await tx.conversation.update({
                  where: { id: conversationId },
                  data: { friendshipId: friendship.id },
                });
              },
              { timeout: 20000, maxWait: 10000 }
            );
            void pushNotification(getIo(), {
              userId: peerId,
              type: "FRIEND_ACCEPTED",
              title: "Friend request accepted",
              body: `${actorName} accepted your friend request. Say hello!`,
            }).catch(() => {});
          } else {
            const existingReq = await prisma.friendRequest.findUnique({
              where: { senderId_receiverId: { senderId: userId, receiverId: peerId } },
              select: { status: true, updatedAt: true },
            });
            const cooldownMs = 30 * 24 * 60 * 60 * 1000;
            if (
              existingReq?.status === "REJECTED" &&
              Date.now() - existingReq.updatedAt.getTime() < cooldownMs
            ) {
              throw new AppError(
                403,
                "REQUEST_COOLDOWN",
                "You cannot re-send this friend request right now"
              );
            }
            await prisma.friendRequest.upsert({
              where: { senderId_receiverId: { senderId: userId, receiverId: peerId } },
              update: { status: "PENDING" },
              create: { senderId: userId, receiverId: peerId },
            });
            void pushNotification(getIo(), {
              userId: peerId,
              type: "FRIEND_REQUEST",
              title: "New friend request",
              body: `${actorName} sent you a friend request in chat.`,
            }).catch(() => {});
            void maybeSendOfflineWakeupEmail(peerId, "FRIEND_REQUEST").catch(() => {});
          }
        } else if (action === "ACCEPT") {
          await prisma.$transaction(
            async (tx) => {
              const existingFriend = await tx.friendship.findUnique({
                where: { userAId_userBId: { userAId, userBId } },
              });
              const accepted = await tx.friendRequest.updateMany({
                where: {
                  senderId: peerId,
                  receiverId: userId,
                  status: "PENDING",
                },
                data: { status: "ACCEPTED" },
              });
              if (accepted.count === 0 && !existingFriend) {
                throw new AppError(
                  404,
                  "REQUEST_NOT_FOUND",
                  "No pending friend request to accept"
                );
              }
              const friendship =
                existingFriend ??
                (await tx.friendship.create({
                  data: { userAId, userBId },
                }));
              await tx.conversation.update({
                where: { id: conversationId },
                data: { friendshipId: friendship.id },
              });
            },
            { timeout: 20000, maxWait: 10000 }
          );
          void pushNotification(getIo(), {
            userId: peerId,
            type: "FRIEND_ACCEPTED",
            title: "Friend request accepted",
            body: `${actorName} accepted your friend request. Say hello!`,
          }).catch(() => {});
        } else {
          await prisma.friendRequest.updateMany({
            where: {
              senderId: peerId,
              receiverId: userId,
              status: "PENDING",
            },
            data: { status: "REJECTED" },
          });
        }
      } else {
        if (action === "SEND" || action === "ACCEPT") {
          await prisma.like.upsert({
            where: { fromUserId_toUserId: { fromUserId: userId, toUserId: peerId } },
            update: { isPass: false },
            create: { fromUserId: userId, toUserId: peerId, isPass: false },
          });
          const reciprocal = await prisma.like.findUnique({
            where: { fromUserId_toUserId: { fromUserId: peerId, toUserId: userId } },
          });
          if (reciprocal && !reciprocal.isPass) {
            await prisma.$transaction(
              async (tx) => {
                const match = await tx.match.upsert({
                  where: { userAId_userBId: { userAId, userBId } },
                  update: {},
                  create: { userAId, userBId },
                });
                await tx.conversation.update({
                  where: { id: conversationId },
                  data: { matchId: match.id },
                });
              },
              { timeout: 20000, maxWait: 10000 }
            );
            void pushNotification(getIo(), {
              userId: peerId,
              type: "NEW_MATCH",
              title: "It's a Match!",
              body: `You and ${actorName} matched in Dating Mode!`,
            }).catch(() => {});
          } else {
            void pushNotification(getIo(), {
              userId: peerId,
              type: "LIKE_RECEIVED",
              title: "Someone liked you in chat",
              body: `${actorName} sent you a Like in Dating Mode.`,
            }).catch(() => {});
          }
        } else {
          await prisma.like.upsert({
            where: { fromUserId_toUserId: { fromUserId: userId, toUserId: peerId } },
            update: { isPass: true },
            create: { fromUserId: userId, toUserId: peerId, isPass: true },
          });
        }
      }

      const updatedConvo = await prisma.conversation.findUniqueOrThrow({
        where: { id: conversationId },
        select: { mode: true, friendshipId: true, matchId: true },
      });
      const connection = await getConversationConnectionState(
        updatedConvo,
        userId,
        peerId
      );

      getIo()
        ?.to(`conversation:${conversationId}`)
        .emit("connection:updated", { conversationId });

      res.json({ connection });
    }
  );

  router.post(
    "/:id/messages",
    validateBody(sendMessageSchema),
    async (req: AuthenticatedRequest, res) => {
      const conversationId = z.string().uuid().parse(req.params.id);
      const userId = req.auth!.userId;

      if (req.body.body && containsSuspiciousLink(req.body.body)) {
        throw new AppError(
          400,
          "SUSPICIOUS_LINK",
          "External links are blocked for safety"
        );
      }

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
      if (!selfMember) {
        throw new AppError(403, "FORBIDDEN", "Not a conversation participant");
      }

      const peer = members.find((m) => m.userId !== userId);
      if (!peer || peer.user.status !== "ACTIVE" || peer.user.deletedAt) {
        throw new AppError(404, "UNAVAILABLE", "Recipient is unavailable");
      }
      if (await isBlockedBetween(userId, peer.userId)) {
        throw new AppError(403, "BLOCKED", "Cannot message a blocked user");
      }

      const message = await prisma.message.create({
        data: {
          conversationId,
          senderId: userId,
          body: req.body.body,
        },
      });

      const io = getIo();
      if (io) {
        io.to(`conversation:${conversationId}`).emit("message:new", message);
        if (peer) {
          io.to(`user:${peer.userId}`).emit("conversation:updated", {
            conversationId,
            lastMessage: message,
          });
        }
      }

      if (peer) {
        const senderName = selfMember.user.profile?.displayName ?? "Someone";
        void pushMessageNotification(io, {
          userId: peer.userId,
          senderName,
          body: req.body.body,
          conversationId,
        }).catch(() => {});
        void maybeSendOfflineWakeupEmail(peer.userId, "MESSAGE").catch(() => {});
      }

      res.status(201).json({ message });
    }
  );

  router.patch("/:id/read", async (req: AuthenticatedRequest, res) => {
    const conversationId = z.string().uuid().parse(req.params.id);
    const userId = req.auth!.userId;

    const member = await prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
    });
    if (!member) {
      throw new AppError(403, "FORBIDDEN", "Not a conversation participant");
    }

    await prisma.message.updateMany({
      where: {
        conversationId,
        senderId: { not: userId },
        readAt: null,
      },
      data: { readAt: new Date() },
    });

    getIo()?.to(`conversation:${conversationId}`).emit("message:read", {
      conversationId,
      readerId: userId,
    });

    res.json({ read: true });
  });

  return router;
}

export async function cleanupOrphanConversations() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const staleRequestCutoff = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000);
  await Promise.all([
    prisma.conversation.deleteMany({
      where: {
        friendshipId: null,
        matchId: null,
        createdAt: { lt: cutoff },
        messages: { none: { createdAt: { gte: cutoff } } },
      },
    }),
    prisma.friendRequest.updateMany({
      where: {
        status: "PENDING",
        createdAt: { lt: staleRequestCutoff },
      },
      data: { status: "REJECTED" },
    }),
  ]);
}

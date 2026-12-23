import type { Server as SocketServer } from "socket.io";
import { prisma } from "../lib/prisma";
import { sendWebPushToUser } from "./web-push";

export async function pushNotification(
  io: SocketServer | null,
  input: {
    userId: string;
    type: string;
    title: string;
    body: string;
    url?: string;
  }
) {
  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
    },
  });
  io?.to(`user:${input.userId}`).emit("notification:new", {
    ...notification,
    ...(input.url ? { url: input.url } : {}),
  });
  void sendWebPushToUser(input.userId, {
    title: input.title,
    body: input.body,
    type: input.type,
    url: input.url,
    tag: `frienly-${input.type}-${notification.id}`,
  }).catch(() => {});
  return notification;
}

export async function pushMessageNotification(
  io: SocketServer | null,
  input: {
    userId: string;
    senderName: string;
    body: string;
    conversationId?: string;
  }
) {
  const recentUnread = await prisma.notification.findFirst({
    where: {
      userId: input.userId,
      type: "NEW_MESSAGE",
      readAt: null,
      createdAt: { gt: new Date(Date.now() - 30_000) },
    },
    select: { id: true },
  });

  const title = `New message from ${input.senderName}`;
  const preview = input.body.slice(0, 90);
  const url = input.conversationId
    ? `/chats?thread=${input.conversationId}`
    : "/chats";

  void sendWebPushToUser(input.userId, {
    title,
    body: preview,
    type: "NEW_MESSAGE",
    url,
    tag: input.conversationId
      ? `frienly-thread-${input.conversationId}`
      : `frienly-msg-${input.senderName.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
  }).catch(() => {});

  if (recentUnread) {
    io?.to(`user:${input.userId}`).emit("notification:new", {
      id: recentUnread.id,
      type: "NEW_MESSAGE",
      title,
      body: preview,
      url,
      readAt: null,
      createdAt: new Date().toISOString(),
    });
    return null;
  }

  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: "NEW_MESSAGE",
      title,
      body: preview,
    },
  });
  io?.to(`user:${input.userId}`).emit("notification:new", {
    ...notification,
    url,
  });
  return notification;
}

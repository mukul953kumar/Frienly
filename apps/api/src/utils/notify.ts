import type { Server as SocketServer } from "socket.io";
import { prisma } from "../lib/prisma";

export async function pushNotification(
  io: SocketServer | null,
  input: {
    userId: string;
    type: string;
    title: string;
    body: string;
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
  io?.to(`user:${input.userId}`).emit("notification:new", notification);
  return notification;
}

export async function pushMessageNotification(
  io: SocketServer | null,
  input: {
    userId: string;
    senderName: string;
    body: string;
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

  if (recentUnread) {
    io?.to(`user:${input.userId}`).emit("notification:new", {
      id: recentUnread.id,
      type: "NEW_MESSAGE",
      title,
      body: preview,
      readAt: null,
      createdAt: new Date().toISOString(),
    });
    return null;
  }

  return pushNotification(io, {
    userId: input.userId,
    type: "NEW_MESSAGE",
    title,
    body: preview,
  });
}

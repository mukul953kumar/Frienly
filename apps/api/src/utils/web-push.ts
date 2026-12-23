import webpush from "web-push";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";

let vapidReady = false;

function ensureVapidConfigured() {
  if (vapidReady) return true;
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    return false;
  }
  webpush.setVapidDetails(
    env.VAPID_SUBJECT,
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY
  );
  vapidReady = true;
  return true;
}

export function isWebPushConfigured() {
  return Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);
}

export function notificationUrlForType(type: string) {
  if (type === "FRIEND_REQUEST" || type === "LIKE_RECEIVED") return "/matches";
  if (type === "FRIEND_ACCEPTED" || type === "NEW_MATCH" || type === "NEW_MESSAGE") {
    return "/chats";
  }
  return "/";
}

export async function sendWebPushToUser(
  userId: string,
  payload: {
    title: string;
    body: string;
    type: string;
    url?: string;
    tag?: string;
  }
) {
  if (!ensureVapidConfigured()) return;

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });

  if (subscriptions.length === 0) return;

  const message = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? notificationUrlForType(payload.type),
    tag: payload.tag ?? `frienly-${payload.type}`,
  });

  const staleIds: string[] = [];

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          message,
          { TTL: 86400 }
        );
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        }
      }
    })
  );

  if (staleIds.length > 0) {
    await prisma.pushSubscription.deleteMany({
      where: { id: { in: staleIds } },
    });
  }
}

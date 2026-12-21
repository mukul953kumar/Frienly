import { prisma } from "../lib/prisma";

const ACTIVITY_THROTTLE_MS = 5 * 60 * 1000;
const lastActivityWrite = new Map<string, number>();
const onlineUserSockets = new Map<string, Set<string>>();

export function touchUserActivity(userId: string) {
  const now = Date.now();
  if (lastActivityWrite.size > 5000) {
    for (const [id, ts] of lastActivityWrite.entries()) {
      if (now - ts > ACTIVITY_THROTTLE_MS) lastActivityWrite.delete(id);
    }
  }
  const prev = lastActivityWrite.get(userId) ?? 0;
  if (now - prev < ACTIVITY_THROTTLE_MS) return;

  lastActivityWrite.set(userId, now);
  void prisma.user
    .update({
      where: { id: userId },
      data: { lastActiveAt: new Date(now) },
    })
    .catch(() => {});
}

export function addOnlineSocket(userId: string, socketId: string) {
  let set = onlineUserSockets.get(userId);
  if (!set) {
    set = new Set<string>();
    onlineUserSockets.set(userId, set);
  }
  set.add(socketId);
  touchUserActivity(userId);
}

export function removeOnlineSocket(userId: string, socketId: string) {
  const set = onlineUserSockets.get(userId);
  if (!set) return;
  set.delete(socketId);
  if (set.size === 0) {
    onlineUserSockets.delete(userId);
  }
}

export function isUserOnline(userId: string) {
  const set = onlineUserSockets.get(userId);
  return Boolean(set && set.size > 0);
}

export function getOnlineUserCount() {
  return onlineUserSockets.size;
}

export function getOnlineUserIds() {
  return Array.from(onlineUserSockets.keys());
}

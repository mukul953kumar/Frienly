import { prisma } from "../lib/prisma";

const recentPairCooldown = new Map<string, number>();

export function addLivePairCooldown(
  userA: string,
  userB: string,
  ttlMs = 20 * 60 * 1000
) {
  const now = Date.now();
  if (recentPairCooldown.size > 500) {
    for (const [key, expiresAt] of recentPairCooldown.entries()) {
      if (expiresAt <= now) recentPairCooldown.delete(key);
    }
  }
  const [a, b] = orderedPair(userA, userB);
  recentPairCooldown.set(`${a}:${b}`, now + ttlMs);
}

export function hasLivePairCooldown(userA: string, userB: string) {
  const [a, b] = orderedPair(userA, userB);
  const key = `${a}:${b}`;
  const expiresAt = recentPairCooldown.get(key);
  if (!expiresAt) return false;
  if (expiresAt <= Date.now()) {
    recentPairCooldown.delete(key);
    return false;
  }
  return true;
}

export function orderedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function fuzzCoordinates(lat: number, lng: number) {
  const step = 0.008;
  const approxLat = Math.round(lat / step) * step;
  const approxLng = Math.round(lng / step) * step;
  return {
    approxLat: Number(approxLat.toFixed(4)),
    approxLng: Number(approxLng.toFixed(4)),
  };
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const km = 2 * r * Math.asin(Math.sqrt(a));
  return Math.max(1, Math.round(km));
}

function normalizeGenderToken(raw: string) {
  const value = raw.trim().toLowerCase();
  if (value === "female" || value === "woman" || value === "women") return "woman";
  if (value === "male" || value === "man" || value === "men") return "man";
  if (value === "everyone" || value === "all") return "everyone";
  return value;
}

function acceptsGender(preferences: string[], gender: string) {
  const target = normalizeGenderToken(gender);
  if (!target || target === "pending") return false;
  return preferences.some((pref) => {
    const p = normalizeGenderToken(pref);
    if (p === "everyone") return true;
    return p === target;
  });
}

export function oppositeGenderPreference(gender?: string | null): string[] {
  if (gender === "Man") return ["Women"];
  if (gender === "Woman") return ["Men"];
  return ["Everyone"];
}

export function isEveryonePreference(preferences?: string[] | null) {
  if (!preferences || preferences.length === 0) return true;
  return preferences.every((pref) => {
    const p = pref.trim().toLowerCase();
    return p === "everyone" || p === "all";
  });
}

export function genderMatchesPreference(
  viewerGender: string,
  viewerInterestedIn: string[],
  candidateGender: string,
  candidateInterestedIn: string[]
) {
  return (
    acceptsGender(viewerInterestedIn, candidateGender) &&
    acceptsGender(candidateInterestedIn, viewerGender)
  );
}

export async function getBlockedUserIds(userId: string) {
  const blocks = await prisma.block.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  const ids = new Set<string>();
  for (const b of blocks) {
    ids.add(b.blockerId === userId ? b.blockedId : b.blockerId);
  }
  return Array.from(ids);
}

export async function isBlockedBetween(userA: string, userB: string) {
  const found = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    },
    select: { id: true },
  });
  return Boolean(found);
}

export async function findOrCreatePairConversation(
  db: Pick<typeof prisma, "conversation">,
  input: {
    mode: "FRIEND" | "DATING";
    userAId: string;
    userBId: string;
    friendshipId?: string;
    matchId?: string;
  }
) {
  const existing = await db.conversation.findFirst({
    where: {
      mode: input.mode,
      AND: [
        { members: { some: { userId: input.userAId } } },
        { members: { some: { userId: input.userBId } } },
      ],
    },
  });

  if (existing) {
    if (
      (input.friendshipId && !existing.friendshipId) ||
      (input.matchId && !existing.matchId)
    ) {
      return db.conversation.update({
        where: { id: existing.id },
        data: {
          ...(input.friendshipId ? { friendshipId: input.friendshipId } : {}),
          ...(input.matchId ? { matchId: input.matchId } : {}),
        },
      });
    }
    return existing;
  }

  return db.conversation.create({
    data: {
      mode: input.mode,
      ...(input.friendshipId ? { friendshipId: input.friendshipId } : {}),
      ...(input.matchId ? { matchId: input.matchId } : {}),
      members: {
        create: [{ userId: input.userAId }, { userId: input.userBId }],
      },
    },
  });
}

export function getActivityStatus(
  lastActiveAt: Date,
  online: boolean,
  nowMs = Date.now()
) {
  if (online) {
    return { label: "Active now", bonusScore: 40, isStale: false };
  }
  const ageMs = Math.max(0, nowMs - lastActiveAt.getTime());
  if (ageMs <= 24 * 60 * 60 * 1000) {
    return { label: "Active today", bonusScore: 28, isStale: false };
  }
  if (ageMs <= 7 * 24 * 60 * 60 * 1000) {
    return { label: "Active this week", bonusScore: 12, isStale: false };
  }
  if (ageMs <= 30 * 24 * 60 * 60 * 1000) {
    return { label: "Active recently", bonusScore: 0, isStale: false };
  }
  return { label: "Inactive", bonusScore: -100, isStale: true };
}

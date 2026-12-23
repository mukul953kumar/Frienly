import { prisma } from "../../lib/prisma";
import { extractAvatarId } from "../../utils/avatars";
import { calculateAge } from "../../utils/crypto";
import {
  genderMatchesPreference,
  getActivityStatus,
  getBlockedUserIds,
  hasLivePairCooldown,
  haversineKm,
  oppositeGenderPreference,
} from "../../utils/domain";
import { AppError } from "../../utils/errors";
import { isUserOnline } from "../../utils/presence";

export interface DiscoverQueryInput {
  mode: "friend" | "dating";
  limit: number;
  ageMin?: number;
  ageMax?: number;
  maxDistanceKm?: number;
  verifiedOnly?: boolean;
  interestedIn?: string[];
  recyclePasses?: boolean;
  excludeIds?: string[];
}

export async function findCandidates(userId: string, query: DiscoverQueryInput) {
  const viewer = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: true,
      modes: true,
      preferences: true,
      location: true,
      verification: { select: { livenessStatus: true } },
      interests: { include: { interest: true } },
    },
  });

  if (!viewer || !viewer.profile) {
    throw new AppError(404, "PROFILE_NOT_FOUND", "Complete your profile first");
  }

  if (viewer.verification?.livenessStatus !== "APPROVED") {
    throw new AppError(
      403,
      "VERIFICATION_REQUIRED",
      "Complete AI live selfie verification before using Smart Match"
    );
  }

  const modeEnabled =
    query.mode === "friend"
      ? viewer.modes?.friendEnabled
      : viewer.modes?.datingEnabled;
  if (!modeEnabled) {
    throw new AppError(
      403,
      "MODE_DISABLED",
      `Enable ${query.mode} mode to discover people here`
    );
  }

  const blockedIds = await getBlockedUserIds(userId);
  const excludedIds = new Set<string>([
    userId,
    ...blockedIds,
    ...(query.excludeIds ?? []),
  ]);

  const incomingRequestMap = new Map<string, string>();
  const incomingLikeSet = new Set<string>();
  const activeRequestCutoff = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000);

  if (query.mode === "dating") {
    const passCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [likes, incomingLikes, matches] = await Promise.all([
      prisma.like.findMany({
        where: { fromUserId: userId },
        select: { toUserId: true, isPass: true, createdAt: true },
      }),
      prisma.like.findMany({
        where: { toUserId: userId, isPass: false },
        select: { fromUserId: true },
      }),
      prisma.match.findMany({
        where: { OR: [{ userAId: userId }, { userBId: userId }] },
        select: { userAId: true, userBId: true },
      }),
    ]);
    for (const l of likes) {
      if (!l.isPass) {
        excludedIds.add(l.toUserId);
      } else if (!query.recyclePasses && l.createdAt >= passCutoff) {
        excludedIds.add(l.toUserId);
      }
    }
    for (const l of incomingLikes) incomingLikeSet.add(l.fromUserId);
    for (const m of matches) {
      excludedIds.add(m.userAId === userId ? m.userBId : m.userAId);
    }
  } else {
    const [sentReqs, incomingReqs, friendships] = await Promise.all([
      prisma.friendRequest.findMany({
        where: {
          senderId: userId,
          status: { in: ["PENDING", "REJECTED"] },
        },
        select: { receiverId: true },
      }),
      prisma.friendRequest.findMany({
        where: {
          receiverId: userId,
          status: "PENDING",
          createdAt: { gte: activeRequestCutoff },
        },
        select: { id: true, senderId: true },
      }),
      prisma.friendship.findMany({
        where: { OR: [{ userAId: userId }, { userBId: userId }] },
        select: { userAId: true, userBId: true },
      }),
    ]);
    for (const r of sentReqs) excludedIds.add(r.receiverId);
    for (const r of incomingReqs) incomingRequestMap.set(r.senderId, r.id);
    for (const f of friendships) {
      excludedIds.add(f.userAId === userId ? f.userBId : f.userAId);
    }
  }

  const viewerInterestSlugs = new Set(
    viewer.interests.map((i) => i.interest.slug)
  );
  const viewerPrefList = query.interestedIn?.length
    ? query.interestedIn
    : query.mode === "friend"
      ? viewer.preferences?.friendInterestedIn ??
        oppositeGenderPreference(viewer.profile.gender)
      : viewer.preferences?.datingInterestedIn ??
        oppositeGenderPreference(viewer.profile.gender);

  const ageMin = Math.max(18, query.ageMin ?? viewer.preferences?.ageMin ?? 18);
  const ageMax = Math.max(ageMin, query.ageMax ?? viewer.preferences?.ageMax ?? 45);
  const maxDistanceKm =
    query.maxDistanceKm ?? viewer.preferences?.maxDistanceKm ?? 25;

  const staleCutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const users = await prisma.user.findMany({
    where: {
      id: { notIn: Array.from(excludedIds) },
      status: "ACTIVE",
      deletedAt: null,
      isAdultVerified: true,
      lastActiveAt: { gte: staleCutoff },
      verification: { livenessStatus: "APPROVED" },
      profile: { isPaused: false, isHidden: false },
      modes:
        query.mode === "friend"
          ? { friendEnabled: true }
          : { datingEnabled: true },
    },
    take: 100,
    orderBy: { lastActiveAt: "desc" },
    select: {
      id: true,
      dob: true,
      lastActiveAt: true,
      profile: true,
      preferences: true,
      location: true,
      photos: { orderBy: { position: "asc" } },
      interests: { include: { interest: true } },
      verification: {
        select: { livenessStatus: true, phoneVerified: true },
      },
    },
  });

  let widerAvailableCount = 0;

  const ranked = users
    .map((candidate) => {
      if (!candidate.profile || hasLivePairCooldown(userId, candidate.id)) {
        return null;
      }
      const age = calculateAge(candidate.dob);
      if (age < ageMin || age > ageMax) return null;

      const candidatePrefs =
        query.mode === "friend"
          ? candidate.preferences?.friendInterestedIn ??
            oppositeGenderPreference(candidate.profile.gender)
          : candidate.preferences?.datingInterestedIn ??
            oppositeGenderPreference(candidate.profile.gender);

      if (
        !genderMatchesPreference(
          viewer.profile!.gender,
          viewerPrefList,
          candidate.profile.gender,
          candidatePrefs
        )
      ) {
        return null;
      }

      const verified =
        candidate.verification?.livenessStatus === "APPROVED" ||
        Boolean(candidate.verification?.phoneVerified);
      if (query.verifiedOnly && !verified) return null;

      const candidateInterests = candidate.interests.map((i) => i.interest);

      let distanceKm: number | null = null;
      if (
        viewer.location &&
        candidate.location &&
        candidate.location.sharingEnabled
      ) {
        distanceKm = haversineKm(
          viewer.location.approxLat,
          viewer.location.approxLng,
          candidate.location.approxLat,
          candidate.location.approxLng
        );
        if (maxDistanceKm > 0 && distanceKm > maxDistanceKm) {
          widerAvailableCount++;
          return null;
        }
      }

      const candidateOnline = isUserOnline(candidate.id);
      const activity = getActivityStatus(candidate.lastActiveAt, candidateOnline);
      if (activity.isStale) return null;

      const sharedInterests = candidateInterests.filter((i) =>
        viewerInterestSlugs.has(i.slug)
      );
      const completeness =
        (candidate.profile.bio ? 10 : 0) +
        (candidate.photos.length > 0 ? 10 : 0);
      const distanceScore =
        distanceKm !== null ? Math.max(0, 20 - distanceKm) : 5;
      const incomingBonus = incomingRequestMap.has(candidate.id)
        ? 110
        : incomingLikeSet.has(candidate.id)
          ? 120
          : 0;
      const onlineBonus = candidateOnline ? 150 : 0;
      const score =
        sharedInterests.length * 25 +
        (verified ? 15 : 0) +
        completeness +
        distanceScore +
        activity.bonusScore +
        onlineBonus +
        incomingBonus;
      const compatibilityScore = Math.min(
        98,
        50 +
          Math.min(25, sharedInterests.length * 10) +
          (verified ? 10 : 0) +
          (distanceKm !== null && distanceKm <= 10 ? 10 : 3) +
          (candidate.profile.bio ? 3 : 0)
      );

      const reasons: string[] = [];
      if (incomingRequestMap.has(candidate.id)) {
        reasons.push("Sent you a friend request");
      } else if (incomingLikeSet.has(candidate.id)) {
        reasons.push("Already interested in matching");
      }
      if (sharedInterests.length > 0) {
        reasons.push(
          `${sharedInterests.length} shared interests: ${sharedInterests
            .map((s) => s.label)
            .join(", ")}`
        );
      }
      if (distanceKm !== null) {
        reasons.push(`~${distanceKm} km away`);
      } else if (candidate.profile.area) {
        reasons.push(`In ${candidate.profile.area}`);
      }
      if (verified) reasons.push("Verified profile");

      return {
        score,
        item: {
          id: candidate.id,
          displayName: candidate.profile.displayName,
          age,
          gender: candidate.profile.gender,
          bio: candidate.profile.bio,
          city: candidate.profile.city,
          area: candidate.profile.area,
          distanceKm,
          verified,
          avatarId: extractAvatarId(candidate.photos),
          photos: [],
          interests: candidateInterests,
          sharedInterests: sharedInterests.map((s) => s.label),
          reasons,
          compatibilityScore,
          incomingRequestId: incomingRequestMap.get(candidate.id) ?? null,
          activityLabel: activity.label,
          isOnline: candidateOnline,
        },
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.score - a.score);

  const sliced = ranked.slice(0, query.limit).map((r) => r.item);
  return { items: sliced, totalEligible: ranked.length, widerAvailableCount };
}

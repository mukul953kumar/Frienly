import { Router } from "express";
import { z } from "zod";
import { env, getSessionCookieOptions } from "../../config/env";
import { prisma } from "../../lib/prisma";
import {
  invalidateUserSessionCache,
  requireAuth,
  type AuthenticatedRequest,
} from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { disconnectUserSockets } from "../../sockets/chat";
import {
  ALL_AVATAR_IDS,
  extractAvatarId,
  isValidAvatarForGender,
} from "../../utils/avatars";
import { calculateAge } from "../../utils/crypto";
import { orderedPair } from "../../utils/domain";
import { AppError } from "../../utils/errors";
import {
  addPhotoSchema,
  updateInterestsSchema,
  updateModesSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from "./profiles.schema";

export const profilesRouter = Router();

profilesRouter.use(requireAuth);

profilesRouter.get("/me", async (req: AuthenticatedRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.auth!.userId },
    select: {
      id: true,
      dob: true,
      profile: true,
      modes: true,
      preferences: true,
      photos: { orderBy: { position: "asc" } },
      interests: { include: { interest: true } },
      verification: {
        select: {
          emailVerified: true,
          phoneVerified: true,
          livenessStatus: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }

  res.json({
    profile: user.profile,
    age: calculateAge(user.dob),
    modes: user.modes,
    preferences: user.preferences,
    avatarId: extractAvatarId(user.photos),
    photos: [],
    interests: user.interests.map((i) => i.interest),
    verification: user.verification,
  });
});

profilesRouter.patch(
  "/me",
  validateBody(updateProfileSchema),
  async (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.userId;
    const { displayName, dob, ...rest } = req.body as {
      displayName?: string;
      dob?: string;
      bio?: string;
      city?: string;
      area?: string;
      relationshipIntention?: string;
      friendshipIntention?: string;
      isPaused?: boolean;
      isHidden?: boolean;
    };

    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        dob: true,
        profile: {
          select: {
            displayName: true,
            nameEditedAt: true,
            dobEditedAt: true,
          },
        },
      },
    });

    if (!currentUser || !currentUser.profile) {
      throw new AppError(404, "PROFILE_NOT_FOUND", "Profile not found");
    }

    const profilePatch: Record<string, unknown> = { ...rest };

    if (
      displayName !== undefined &&
      displayName !== currentUser.profile.displayName
    ) {
      if (currentUser.profile.nameEditedAt) {
        throw new AppError(
          409,
          "NAME_ALREADY_EDITED",
          "Display name can only be changed once"
        );
      }
      profilePatch.displayName = displayName;
      profilePatch.nameEditedAt = new Date();
    }

    let nextDob: Date | undefined;
    if (dob !== undefined) {
      const parsedDob = new Date(dob);
      const currentDobIso = currentUser.dob.toISOString().slice(0, 10);
      const nextDobIso = parsedDob.toISOString().slice(0, 10);
      if (nextDobIso !== currentDobIso) {
        if (currentUser.profile.dobEditedAt) {
          throw new AppError(
            409,
            "DOB_ALREADY_EDITED",
            "Age / date of birth can only be changed once"
          );
        }
        const nextAge = calculateAge(parsedDob);
        if (nextAge < 18 || nextAge > 100) {
          throw new AppError(
            403,
            "AGE_RESTRICTED",
            "Users must be between 18 and 100"
          );
        }
        nextDob = parsedDob;
        profilePatch.dobEditedAt = new Date();
      }
    }

    const [profile] = await prisma.$transaction(
      [
        prisma.profile.update({
          where: { userId },
          data: profilePatch,
        }),
        ...(nextDob
          ? [
              prisma.user.update({
                where: { id: userId },
                data: { dob: nextDob },
              }),
            ]
          : []),
      ]
    );

    res.json({ profile });
  }
);

profilesRouter.patch(
  "/me/modes",
  validateBody(updateModesSchema),
  async (req: AuthenticatedRequest, res) => {
    const modes = await prisma.userMode.upsert({
      where: { userId: req.auth!.userId },
      update: req.body,
      create: { userId: req.auth!.userId, ...req.body },
    });
    res.json({ modes });
  }
);

profilesRouter.patch(
  "/me/preferences",
  validateBody(updatePreferencesSchema),
  async (req: AuthenticatedRequest, res) => {
    const existing = await prisma.userPreference.findUnique({
      where: { userId: req.auth!.userId },
    });
    const nextMin = req.body.ageMin ?? existing?.ageMin ?? 18;
    const nextMax = req.body.ageMax ?? existing?.ageMax ?? 35;
    if (nextMin > nextMax) {
      throw new AppError(400, "INVALID_AGE_RANGE", "ageMin cannot exceed ageMax");
    }

    const preferences = await prisma.userPreference.upsert({
      where: { userId: req.auth!.userId },
      update: req.body,
      create: { userId: req.auth!.userId, ...req.body },
    });
    res.json({ preferences });
  }
);

profilesRouter.put(
  "/me/interests",
  validateBody(updateInterestsSchema),
  async (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.userId;
    const items: Array<{ slug: string; label: string; emoji: string }> =
      req.body.interests;

    const saved = await prisma.$transaction(
      async (tx) => {
        await tx.userInterest.deleteMany({ where: { userId } });
        const resolved = await Promise.all(
          items.map((item) =>
            tx.interest.upsert({
              where: { slug: item.slug.toLowerCase() },
              update: { label: item.label, emoji: item.emoji },
              create: {
                slug: item.slug.toLowerCase(),
                label: item.label,
                emoji: item.emoji,
              },
            })
          )
        );
        if (resolved.length > 0) {
          await tx.userInterest.createMany({
            data: resolved.map((interest) => ({
              userId,
              interestId: interest.id,
            })),
          });
        }
        return resolved;
      },
      { timeout: 20000, maxWait: 10000 }
    );

    res.json({ interests: saved });
  }
);

const setAvatarSchema = z.object({
  avatarId: z.enum(ALL_AVATAR_IDS),
});

profilesRouter.put(
  "/me/avatar",
  validateBody(setAvatarSchema),
  async (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.userId;
    const profile = await prisma.profile.findUnique({
      where: { userId },
      select: { gender: true },
    });
    if (!profile) {
      throw new AppError(404, "PROFILE_NOT_FOUND", "Profile not found");
    }
    if (!isValidAvatarForGender(req.body.avatarId, profile.gender)) {
      throw new AppError(
        400,
        "AVATAR_GENDER_MISMATCH",
        "Choose a cartoon character matching your verified gender"
      );
    }

    const stored = `avatar:${req.body.avatarId}`;
    await prisma.$transaction(
      async (tx) => {
        await tx.profilePhoto.deleteMany({ where: { userId } });
        await tx.profilePhoto.create({
          data: { userId, url: stored, position: 0 },
        });
      },
      { timeout: 20000, maxWait: 10000 }
    );

    res.json({ avatarId: req.body.avatarId });
  }
);

profilesRouter.post("/me/photos", async (_req, _res) => {
  throw new AppError(
    403,
    "PHOTO_UPLOAD_DISABLED",
    "Profile photo uploads are disabled for safety"
  );
});

profilesRouter.delete("/me/photos/:photoId", async (req: AuthenticatedRequest, res) => {
  const photoId = z.string().uuid().parse(req.params.photoId);
  await prisma.profilePhoto.deleteMany({
    where: { id: photoId, userId: req.auth!.userId },
  });
  res.json({ deleted: true });
});

profilesRouter.delete("/me", async (req: AuthenticatedRequest, res) => {
  const userId = req.auth!.userId;
  invalidateUserSessionCache(userId);
  disconnectUserSockets(userId);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { status: "DELETED", deletedAt: new Date() },
    }),
    prisma.deviceSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  res.clearCookie(env.COOKIE_NAME, getSessionCookieOptions());
  res.json({ deleted: true });
});

profilesRouter.get("/:id", async (req: AuthenticatedRequest, res) => {
  const targetId = z.string().uuid().parse(req.params.id);
  const viewerId = req.auth!.userId;

  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: viewerId, blockedId: targetId },
        { blockerId: targetId, blockedId: viewerId },
      ],
    },
  });
  if (block) {
    throw new AppError(404, "PROFILE_NOT_FOUND", "Profile unavailable");
  }

  if (targetId !== viewerId && req.auth!.role === "USER") {
    const [userAId, userBId] = orderedPair(viewerId, targetId);
    const [friendship, match, reqLink, likeLink, sharedConvo] = await Promise.all([
      prisma.friendship.findUnique({
        where: { userAId_userBId: { userAId, userBId } },
        select: { id: true },
      }),
      prisma.match.findUnique({
        where: { userAId_userBId: { userAId, userBId } },
        select: { id: true },
      }),
      prisma.friendRequest.findFirst({
        where: {
          OR: [
            { senderId: viewerId, receiverId: targetId },
            { senderId: targetId, receiverId: viewerId },
          ],
        },
        select: { id: true },
      }),
      prisma.like.findFirst({
        where: {
          isPass: false,
          OR: [
            { fromUserId: viewerId, toUserId: targetId },
            { fromUserId: targetId, toUserId: viewerId },
          ],
        },
        select: { fromUserId: true },
      }),
      prisma.conversation.findFirst({
        where: {
          AND: [
            { members: { some: { userId: viewerId } } },
            { members: { some: { userId: targetId } } },
          ],
        },
        select: { id: true },
      }),
    ]);

    if (!friendship && !match && !reqLink && !likeLink && !sharedConvo) {
      throw new AppError(403, "FORBIDDEN", "Profile is not accessible");
    }
  }

  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: {
      id: true,
      dob: true,
      status: true,
      deletedAt: true,
      profile: true,
      modes: true,
      photos: { orderBy: { position: "asc" } },
      interests: { include: { interest: true } },
      verification: {
        select: {
          livenessStatus: true,
          phoneVerified: true,
        },
      },
    },
  });

  if (
    !target ||
    target.deletedAt ||
    target.status !== "ACTIVE" ||
    !target.profile ||
    target.profile.isPaused ||
    target.profile.isHidden
  ) {
    throw new AppError(404, "PROFILE_NOT_FOUND", "Profile unavailable");
  }

  res.json({
    id: target.id,
    age: calculateAge(target.dob),
    displayName: target.profile.displayName,
    gender: target.profile.gender,
    bio: target.profile.bio,
    city: target.profile.city,
    area: target.profile.area,
    relationshipIntention: target.profile.relationshipIntention,
    friendshipIntention: target.profile.friendshipIntention,
    modes: target.modes,
    avatarId: extractAvatarId(target.photos),
    photos: [],
    interests: target.interests.map((i) => i.interest),
    verified:
      target.verification?.livenessStatus === "APPROVED" ||
      Boolean(target.verification?.phoneVerified),
  });
});

import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { isValidAvatarForGender } from "../../utils/avatars";
import {
  isEveryonePreference,
  oppositeGenderPreference,
} from "../../utils/domain";
import { analyzeLiveSelfie } from "./selfie-ai";

export const verificationRouter = Router();

verificationRouter.use(requireAuth);

const submitSelfieSchema = z.object({
  selfieImage: z.string().trim().min(50).max(950_000),
});

verificationRouter.get("/me", async (req: AuthenticatedRequest, res) => {
  const [verification, profile] = await Promise.all([
    prisma.verification.findUnique({
      where: { userId: req.auth!.userId },
      select: {
        emailVerified: true,
        phoneVerified: true,
        livenessStatus: true,
        reviewedAt: true,
        updatedAt: true,
      },
    }),
    prisma.profile.findUnique({
      where: { userId: req.auth!.userId },
      select: { gender: true },
    }),
  ]);
  res.json({ verification, gender: profile?.gender ?? null });
});

verificationRouter.post(
  "/selfie",
  validateBody(submitSelfieSchema),
  async (req: AuthenticatedRequest, res) => {
    const userId = req.auth!.userId;
    const analysis = await analyzeLiveSelfie(req.body.selfieImage);

    const [existingVerification, existingProfile, existingPrefs, existingPhotos] =
      await Promise.all([
        prisma.verification.findUnique({
          where: { userId },
          select: { livenessStatus: true },
        }),
        prisma.profile.findUnique({
          where: { userId },
          select: { gender: true },
        }),
        prisma.userPreference.findUnique({
          where: { userId },
          select: { friendInterestedIn: true, datingInterestedIn: true },
        }),
        prisma.profilePhoto.findMany({
          where: { userId },
          orderBy: { position: "asc" },
        }),
      ]);

    const opposite = oppositeGenderPreference(analysis.detectedGender);
    const isPendingGender = !existingProfile?.gender || existingProfile.gender === "Pending";
    const nextFriendPref =
      isPendingGender && isEveryonePreference(existingPrefs?.friendInterestedIn)
        ? opposite
        : existingPrefs?.friendInterestedIn?.length
          ? existingPrefs.friendInterestedIn
          : opposite;
    const nextDatingPref =
      isPendingGender && isEveryonePreference(existingPrefs?.datingInterestedIn)
        ? opposite
        : existingPrefs?.datingInterestedIn?.length
          ? existingPrefs.datingInterestedIn
          : opposite;

    const currentAvatar = existingPhotos[0]?.url?.replace(/^avatar:/, "") ?? "";
    const defaultAvatarId =
      analysis.detectedGender === "Man" ? "male-1" : "female-1";
    const keepCurrent = isValidAvatarForGender(
      currentAvatar,
      analysis.detectedGender
    );

    const [verification] = await prisma.$transaction(
      [
        prisma.verification.upsert({
          where: { userId },
          update: {
            selfieEvidenceUrl: null,
            livenessStatus: "APPROVED",
            reviewedAt: new Date(),
          },
          create: {
            userId,
            selfieEvidenceUrl: null,
            livenessStatus: "APPROVED",
            reviewedAt: new Date(),
          },
          select: {
            emailVerified: true,
            phoneVerified: true,
            livenessStatus: true,
            reviewedAt: true,
            updatedAt: true,
          },
        }),
        prisma.profile.update({
          where: { userId },
          data: { gender: analysis.detectedGender },
        }),
        prisma.userPreference.upsert({
          where: { userId },
          update: {
            friendInterestedIn: nextFriendPref,
            datingInterestedIn: nextDatingPref,
          },
          create: {
            userId,
            friendInterestedIn: opposite,
            datingInterestedIn: opposite,
          },
        }),
        ...(!keepCurrent
          ? [
              prisma.profilePhoto.deleteMany({ where: { userId } }),
              prisma.profilePhoto.create({
                data: {
                  userId,
                  url: `avatar:${defaultAvatarId}`,
                  position: 0,
                },
              }),
            ]
          : []),
      ]
    );

    res.status(200).json({
      verified: true,
      detectedGender: analysis.detectedGender,
      confidence: analysis.confidence,
      verification,
    });
  }
);

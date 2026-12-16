import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { orderedPair } from "../../utils/domain";
import { AppError } from "../../utils/errors";

export const safetyRouter = Router();

const blockSchema = z.object({
  targetUserId: z.string().uuid(),
});

const reportSchema = z.object({
  targetUserId: z.string().uuid(),
  reason: z.string().trim().min(2).max(100),
  details: z.string().trim().max(500).default(""),
});

safetyRouter.post(
  "/blocks",
  requireAuth,
  validateBody(blockSchema),
  async (req: AuthenticatedRequest, res) => {
    const blockerId = req.auth!.userId;
    const blockedId = req.body.targetUserId;
    if (blockerId === blockedId) {
      throw new AppError(400, "INVALID_TARGET", "Cannot block yourself");
    }

    const targetExists = await prisma.user.findUnique({
      where: { id: blockedId },
      select: { id: true },
    });
    if (!targetExists) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }

    const [userAId, userBId] = orderedPair(blockerId, blockedId);

    await prisma.$transaction([
      prisma.block.upsert({
        where: { blockerId_blockedId: { blockerId, blockedId } },
        update: {},
        create: { blockerId, blockedId },
      }),
      prisma.friendRequest.deleteMany({
        where: {
          OR: [
            { senderId: blockerId, receiverId: blockedId },
            { senderId: blockedId, receiverId: blockerId },
          ],
        },
      }),
      prisma.friendship.deleteMany({
        where: { userAId, userBId },
      }),
      prisma.match.deleteMany({
        where: { userAId, userBId },
      }),
      prisma.like.deleteMany({
        where: {
          OR: [
            { fromUserId: blockerId, toUserId: blockedId },
            { fromUserId: blockedId, toUserId: blockerId },
          ],
        },
      }),
    ]);

    res.status(201).json({ blocked: true });
  }
);

safetyRouter.delete(
  "/blocks/:targetUserId",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const targetUserId = z.string().uuid().parse(req.params.targetUserId);
    await prisma.block.deleteMany({
      where: { blockerId: req.auth!.userId, blockedId: targetUserId },
    });
    res.json({ unblocked: true });
  }
);

safetyRouter.get(
  "/blocks",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
  const blocks = await prisma.block.findMany({
    where: { blockerId: req.auth!.userId },
    include: {
      blocked: {
        select: {
          id: true,
          profile: { select: { displayName: true } },
        },
      },
    },
  });
  res.json({ blocks });
});

safetyRouter.post(
  "/reports",
  requireAuth,
  validateBody(reportSchema),
  async (req: AuthenticatedRequest, res) => {
    const reporterId = req.auth!.userId;
    if (reporterId === req.body.targetUserId) {
      throw new AppError(400, "INVALID_TARGET", "Cannot report yourself");
    }

    const [targetUser, existingOpen] = await Promise.all([
      prisma.user.findUnique({
        where: { id: req.body.targetUserId },
        select: { id: true },
      }),
      prisma.report.findFirst({
        where: {
          reporterId,
          targetUserId: req.body.targetUserId,
          status: "OPEN",
        },
        select: { id: true },
      }),
    ]);

    if (!targetUser) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }
    if (existingOpen) {
      throw new AppError(
        409,
        "REPORT_ALREADY_OPEN",
        "You already have an open report for this user"
      );
    }

    const report = await prisma.report.create({
      data: {
        reporterId,
        targetUserId: req.body.targetUserId,
        reason: req.body.reason,
        details: req.body.details,
      },
    });
    res.status(201).json({ reportId: report.id, status: report.status });
  }
);

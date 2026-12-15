import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import {
  invalidateUserSessionCache,
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { disconnectUserSockets } from "../../sockets/chat";
import { AppError } from "../../utils/errors";
import { computeRiskScore } from "../../utils/safety-checks";

export const adminRouter = Router();

adminRouter.use(requireAuth);
adminRouter.use(requireRole("SUPPORT_AGENT", "MODERATOR", "SUPER_ADMIN"));

const userStatusSchema = z.object({
  status: z.enum(["ACTIVE", "RESTRICTED", "SUSPENDED", "BANNED"]),
  reason: z.string().trim().min(3).max(300),
});

const reviewReportSchema = z.object({
  status: z.enum(["REVIEWED", "DISMISSED"]),
  note: z.string().trim().max(300).default(""),
});

const reviewVerificationSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
});

adminRouter.get("/stats", async (_req, res) => {
  const [
    totalUsers,
    activeUsers,
    friendModeUsers,
    datingModeUsers,
    pendingVerifications,
    approvedVerifications,
    openReports,
    suspendedUsers,
    bannedUsers,
  ] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { status: "ACTIVE", deletedAt: null } }),
    prisma.userMode.count({ where: { friendEnabled: true } }),
    prisma.userMode.count({ where: { datingEnabled: true } }),
    prisma.verification.count({ where: { livenessStatus: "PENDING" } }),
    prisma.verification.count({ where: { livenessStatus: "APPROVED" } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.user.count({ where: { status: "BANNED" } }),
  ]);

  res.json({
    stats: {
      totalUsers,
      activeUsers,
      friendModeUsers,
      datingModeUsers,
      pendingVerifications,
      approvedVerifications,
      openReports,
      suspendedUsers,
      bannedUsers,
    },
  });
});

adminRouter.get("/users", async (req, res) => {
  const q = z.string().trim().max(80).optional().parse(req.query.q);
  const status = z
    .enum(["ACTIVE", "RESTRICTED", "SUSPENDED", "BANNED", "DELETED"])
    .optional()
    .parse(req.query.status);

  const users = await prisma.user.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: "insensitive" } },
              { phone: { contains: q } },
              {
                profile: {
                  displayName: { contains: q, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    },
    take: 30,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      phone: true,
      status: true,
      role: true,
      createdAt: true,
      profile: { select: { displayName: true, city: true, area: true } },
      verification: {
        select: { livenessStatus: true, phoneVerified: true, emailVerified: true },
      },
      _count: { select: { reportsReceived: true } },
    },
  });

  res.json({
    users: users.map((u) => {
      const accountAgeHours = Math.max(
        1,
        Math.floor((Date.now() - u.createdAt.getTime()) / 3_600_000)
      );
      const isVerified =
        u.verification?.livenessStatus === "APPROVED" ||
        Boolean(u.verification?.phoneVerified);
      return {
        ...u,
        riskScore: computeRiskScore({
          openReports: u._count.reportsReceived,
          isVerified,
          accountAgeHours,
        }),
      };
    }),
  });
});

adminRouter.patch(
  "/users/:id/status",
  requireRole("MODERATOR", "SUPER_ADMIN"),
  validateBody(userStatusSchema),
  async (req: AuthenticatedRequest, res) => {
    const targetId = z.string().uuid().parse(req.params.id);
    if (targetId === req.auth!.userId) {
      throw new AppError(400, "INVALID_TARGET", "Cannot change own account status");
    }

    const targetAccount = await prisma.user.findUnique({
      where: { id: targetId },
      select: { role: true },
    });
    if (!targetAccount) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }
    if (req.auth!.role !== "SUPER_ADMIN" && targetAccount.role !== "USER") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only Super Admin can change staff account status"
      );
    }

    const { status, reason } = req.body;
    const revokeSessions = status === "SUSPENDED" || status === "BANNED";

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetId },
        data: { status },
        select: { id: true, status: true },
      });

      if (revokeSessions) {
        invalidateUserSessionCache(targetId);
        disconnectUserSockets(targetId);
        await tx.deviceSession.updateMany({
          where: { userId: targetId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await tx.notification.create({
        data: {
          userId: targetId,
          type: "ACCOUNT_STATUS",
          title: `Account status: ${status}`,
          body: reason,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.auth!.userId,
          action: "USER_STATUS_CHANGE",
          targetId,
          metadata: { status, reason },
        },
      });

      return user;
    }, { timeout: 20000, maxWait: 10000 });

    res.json({ user: updated });
  }
);

adminRouter.get("/reports", async (req, res) => {
  const status = z
    .enum(["OPEN", "REVIEWED", "DISMISSED"])
    .default("OPEN")
    .parse(req.query.status);

  const reports = await prisma.report.findMany({
    where: { status },
    take: 40,
    orderBy: { createdAt: "desc" },
    include: {
      reporter: {
        select: { id: true, profile: { select: { displayName: true } } },
      },
      targetUser: {
        select: {
          id: true,
          status: true,
          profile: { select: { displayName: true, city: true } },
        },
      },
    },
  });

  res.json({ reports });
});

adminRouter.patch(
  "/reports/:id",
  requireRole("MODERATOR", "SUPER_ADMIN"),
  validateBody(reviewReportSchema),
  async (req: AuthenticatedRequest, res) => {
    const reportId = z.string().uuid().parse(req.params.id);

    const report = await prisma.$transaction(async (tx) => {
      const updated = await tx.report.update({
        where: { id: reportId },
        data: { status: req.body.status },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.auth!.userId,
          action: "REPORT_REVIEWED",
          targetId: reportId,
          metadata: { status: req.body.status, note: req.body.note },
        },
      });

      return updated;
    }, { timeout: 20000, maxWait: 10000 });

    res.json({ report });
  }
);

adminRouter.get("/verifications", async (_req, res) => {
  const queue = await prisma.verification.findMany({
    where: { livenessStatus: "PENDING" },
    take: 30,
    orderBy: { updatedAt: "asc" },
    include: {
      user: {
        select: {
          id: true,
          profile: { select: { displayName: true, city: true } },
          photos: { take: 1, orderBy: { position: "asc" } },
        },
      },
    },
  });
  res.json({ verifications: queue });
});

adminRouter.patch(
  "/verifications/:userId",
  requireRole("MODERATOR", "SUPER_ADMIN"),
  validateBody(reviewVerificationSchema),
  async (req: AuthenticatedRequest, res) => {
    const targetUserId = z.string().uuid().parse(req.params.userId);
    const { decision } = req.body;

    const verification = await prisma.$transaction(async (tx) => {
      const updated = await tx.verification.update({
        where: { userId: targetUserId },
        data: {
          livenessStatus: decision,
          reviewedBy: req.auth!.userId,
          reviewedAt: new Date(),
        },
        select: { userId: true, livenessStatus: true, reviewedAt: true },
      });

      await tx.notification.create({
        data: {
          userId: targetUserId,
          type: "VERIFICATION_STATUS",
          title:
            decision === "APPROVED"
              ? "Profile verified!"
              : "Verification needs another try",
          body:
            decision === "APPROVED"
              ? "Your live selfie check passed."
              : "Please upload a clearer live selfie.",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.auth!.userId,
          action: "VERIFICATION_REVIEWED",
          targetId: targetUserId,
          metadata: { decision },
        },
      });

      return updated;
    }, { timeout: 20000, maxWait: 10000 });

    res.json({ verification });
  }
);

adminRouter.get(
  "/audit-logs",
  requireRole("MODERATOR", "SUPER_ADMIN"),
  async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      take: 50,
      orderBy: { createdAt: "desc" },
      include: {
        actor: {
          select: {
            id: true,
            role: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    });
    res.json({ logs });
  }
);

import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const limit = z.coerce.number().int().min(1).max(50).default(20).parse(req.query.limit);
  const notifications = await prisma.notification.findMany({
    where: { userId: req.auth!.userId },
    take: limit,
    orderBy: { createdAt: "desc" },
  });
  res.json({ notifications });
});

notificationsRouter.patch("/read-all", async (req: AuthenticatedRequest, res) => {
  await prisma.notification.updateMany({
    where: { userId: req.auth!.userId, readAt: null },
    data: { readAt: new Date() },
  });
  res.json({ readAll: true });
});

notificationsRouter.patch("/:id/read", async (req: AuthenticatedRequest, res) => {
  const id = z.string().uuid().parse(req.params.id);
  await prisma.notification.updateMany({
    where: { id, userId: req.auth!.userId, readAt: null },
    data: { readAt: new Date() },
  });
  res.json({ read: true });
});

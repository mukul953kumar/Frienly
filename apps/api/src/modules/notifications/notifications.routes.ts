import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { isWebPushConfigured } from "../../utils/web-push";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

const subscribeSchema = z.object({
  endpoint: z
    .string()
    .url()
    .refine((val) => val.startsWith("https://"), "Push endpoint must use HTTPS"),
  keys: z.object({
    p256dh: z.string().min(10).max(300),
    auth: z.string().min(6).max(120),
  }),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().url(),
});

notificationsRouter.get("/", async (req: AuthenticatedRequest, res) => {
  const limit = z.coerce.number().int().min(1).max(50).default(20).parse(req.query.limit);
  const notifications = await prisma.notification.findMany({
    where: { userId: req.auth!.userId },
    take: limit,
    orderBy: { createdAt: "desc" },
  });
  res.json({ notifications });
});

notificationsRouter.get("/push/vapid-public-key", (_req, res) => {
  res.json({
    enabled: isWebPushConfigured(),
    publicKey: isWebPushConfigured() ? env.VAPID_PUBLIC_KEY : null,
  });
});

notificationsRouter.post(
  "/push/subscribe",
  validateBody(subscribeSchema),
  async (req: AuthenticatedRequest, res) => {
    const { endpoint, keys } = req.body as z.infer<typeof subscribeSchema>;
    const userAgent =
      typeof req.headers["user-agent"] === "string"
        ? req.headers["user-agent"].slice(0, 255)
        : null;

    await prisma.pushSubscription.upsert({
      where: { endpoint },
      update: {
        userId: req.auth!.userId,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent,
      },
      create: {
        userId: req.auth!.userId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent,
      },
    });

    res.status(201).json({ subscribed: true });
  }
);

notificationsRouter.post(
  "/push/unsubscribe",
  validateBody(unsubscribeSchema),
  async (req: AuthenticatedRequest, res) => {
    const { endpoint } = req.body as z.infer<typeof unsubscribeSchema>;
    await prisma.pushSubscription.deleteMany({
      where: { endpoint, userId: req.auth!.userId },
    });
    res.json({ unsubscribed: true });
  }
);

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

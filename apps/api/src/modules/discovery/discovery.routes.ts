import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { requireAuth, type AuthenticatedRequest } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { getLiveQueueCount } from "../../sockets/chat";
import { fuzzCoordinates } from "../../utils/domain";
import { getOnlineUserCount } from "../../utils/presence";
import { findCandidates } from "./discovery.service";

export const discoveryRouter = Router();

discoveryRouter.get("/presence", (_req, res) => {
  res.json({
    onlineCount: getOnlineUserCount(),
    liveQueueCount: getLiveQueueCount(),
  });
});

const smartMatchQuerySchema = z.object({
  mode: z.enum(["friend", "dating"]).default("friend"),
  ageMin: z.coerce.number().int().min(18).max(99).optional(),
  ageMax: z.coerce.number().int().min(18).max(99).optional(),
  maxDistanceKm: z.coerce
    .number()
    .int()
    .min(0)
    .max(100)
    .refine((v) => v === 0 || v >= 2, {
      message: "Use 0 for Any or at least 2 km",
    })
    .optional(),
  verifiedOnly: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  interestedIn: z.string().max(60).optional(),
  recyclePasses: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .optional(),
  exclude: z.string().optional(),
});

const updateLocationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  city: z.string().trim().max(80).default(""),
  area: z.string().trim().max(80).default(""),
  sharingEnabled: z.boolean().default(true),
});

discoveryRouter.get(
  "/smart-match",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const query = smartMatchQuerySchema.parse(req.query);
    const excludeIds = (query.exclude ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => z.string().uuid().safeParse(s).success);

    const interestedInList = (query.interestedIn ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => ["Women", "Men", "Everyone", "women", "men", "everyone"].includes(s));

    const data = await findCandidates(req.auth!.userId, {
      mode: query.mode,
      limit: 1,
      ageMin: query.ageMin,
      ageMax: query.ageMax,
      maxDistanceKm: query.maxDistanceKm,
      verifiedOnly: query.verifiedOnly,
      interestedIn: interestedInList.length > 0 ? interestedInList : undefined,
      recyclePasses: query.recyclePasses,
      excludeIds,
    });

    res.json({
      pick: data.items[0] ?? null,
      remainingCount: Math.max(0, data.totalEligible - 1),
      widerAvailableCount: data.widerAvailableCount,
      onlineCount: getOnlineUserCount(),
      liveQueueCount: getLiveQueueCount(),
    });
  }
);

discoveryRouter.put(
  "/locations/me",
  requireAuth,
  validateBody(updateLocationSchema),
  async (req: AuthenticatedRequest, res) => {
    const fuzzed = fuzzCoordinates(req.body.lat, req.body.lng);
    const location = await prisma.userLocation.upsert({
      where: { userId: req.auth!.userId },
      update: {
        approxLat: fuzzed.approxLat,
        approxLng: fuzzed.approxLng,
        city: req.body.city,
        area: req.body.area,
        sharingEnabled: req.body.sharingEnabled,
      },
      create: {
        userId: req.auth!.userId,
        approxLat: fuzzed.approxLat,
        approxLng: fuzzed.approxLng,
        city: req.body.city,
        area: req.body.area,
        sharingEnabled: req.body.sharingEnabled,
      },
    });
    res.json({
      city: location.city,
      area: location.area,
      sharingEnabled: location.sharingEnabled,
      updatedAt: location.updatedAt,
    });
  }
);

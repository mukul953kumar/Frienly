import { z } from "zod";

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(50).optional(),
  dob: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Valid date of birth required",
    })
    .optional(),
  bio: z.string().trim().max(500).optional(),
  city: z.string().trim().max(80).optional(),
  area: z.string().trim().max(80).optional(),
  relationshipIntention: z.string().trim().max(120).optional(),
  friendshipIntention: z.string().trim().max(120).optional(),
  isPaused: z.boolean().optional(),
  isHidden: z.boolean().optional(),
});

export const updateModesSchema = z
  .object({
    friendEnabled: z.boolean(),
    datingEnabled: z.boolean(),
  })
  .refine((m) => m.friendEnabled || m.datingEnabled, {
    message: "At least one mode must remain enabled",
  });

export const updatePreferencesSchema = z
  .object({
    friendInterestedIn: z.array(z.string().trim().min(1).max(30)).min(1).optional(),
    datingInterestedIn: z.array(z.string().trim().min(1).max(30)).min(1).optional(),
    ageMin: z.number().int().min(18).max(99).optional(),
    ageMax: z.number().int().min(18).max(99).optional(),
    maxDistanceKm: z
      .number()
      .int()
      .min(0)
      .max(100)
      .refine((v) => v === 0 || v >= 2, {
        message: "Use 0 for Any or at least 2 km",
      })
      .optional(),
  })
  .refine(
    (d) => d.ageMin === undefined || d.ageMax === undefined || d.ageMin <= d.ageMax,
    { message: "ageMin cannot exceed ageMax" }
  );

export const updateInterestsSchema = z.object({
  interests: z
    .array(
      z.object({
        slug: z.string().trim().min(1).max(40),
        label: z.string().trim().min(1).max(40),
        emoji: z.string().trim().max(8).default(""),
      })
    )
    .max(15),
});

export const addPhotoSchema = z.object({
  url: z.string().trim().url(),
  position: z.number().int().min(0).max(5).default(0),
});

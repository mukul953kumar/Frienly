import { z } from "zod";

export const sendOtpSchema = z.object({
  target: z.string().trim().min(3).max(120),
  channel: z.enum(["EMAIL", "PHONE"]),
});

export const verifyOtpSchema = z.object({
  target: z.string().trim().min(3).max(120),
  channel: z.enum(["EMAIL", "PHONE"]),
  code: z.string().trim().regex(/^\d{6}$/),
});

export const registerSchema = z
  .object({
    email: z.string().trim().email().optional(),
    phone: z.string().trim().min(8).max(20).optional(),
    password: z.string().min(8).max(72).optional(),
    dob: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Valid date of birth required",
    }),
    displayName: z.string().trim().min(2).max(50),
    gender: z.string().trim().min(1).max(30).default("Pending"),
    interestedIn: z.array(z.string().trim().min(1).max(30)).min(1).optional(),
    friendEnabled: z.boolean().default(true),
    datingEnabled: z.boolean().default(false),
    acceptTerms: z.literal(true),
    otpCode: z.string().trim().regex(/^\d{6}$/).optional(),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Email or phone is required",
  })
  .refine((data) => Boolean(data.password || data.otpCode), {
    message: "Password is required",
  });

export const loginSchema = z
  .object({
    target: z.string().trim().min(3).max(120),
    password: z.string().min(1).optional(),
    otpCode: z.string().trim().regex(/^\d{6}$/).optional(),
  })
  .refine((data) => Boolean(data.password || data.otpCode), {
    message: "Password or OTP code is required",
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(8).max(72),
});

export const googleAuthSchema = z.object({
  idToken: z.string().trim().min(20),
  dob: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Valid date of birth required",
    })
    .optional(),
  displayName: z.string().trim().min(2).max(50).optional(),
  gender: z.string().trim().min(1).max(30).optional(),
  interestedIn: z.array(z.string().trim().min(1).max(30)).min(1).optional(),
  friendEnabled: z.boolean().default(true),
  datingEnabled: z.boolean().default(false),
  acceptTerms: z.boolean().optional(),
});

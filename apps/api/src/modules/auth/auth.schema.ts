import { z } from "zod";

export const sendEmailOtpSchema = z.object({
  email: z.string().trim().email(),
  purpose: z.enum(["REGISTER", "VERIFY", "RESET_PASSWORD"]).default("REGISTER"),
});

export const verifyEmailOtpSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/),
});

export const verifyRegisterOtpSchema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().regex(/^\d{6}$/),
});

export const resetPasswordSchema = z
  .object({
    email: z.string().trim().email(),
    otpCode: z.string().trim().regex(/^\d{6}$/).optional(),
    verificationToken: z.string().trim().min(20).max(200).optional(),
    newPassword: z.string().min(8).max(72),
  })
  .refine((d) => Boolean(d.otpCode || d.verificationToken), {
    message: "Verification code or token is required",
  });

export const registerSchema = z
  .object({
    email: z.string().trim().email().optional(),
    phone: z.string().trim().min(8).max(20).optional(),
    password: z.string().min(8).max(72),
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
    verificationToken: z.string().trim().min(20).max(200).optional(),
  })
  .refine((data) => Boolean(data.email || data.phone), {
    message: "Email or phone is required",
  });

export const loginSchema = z.object({
  target: z.string().trim().min(3).max(120),
  password: z.string().min(1).max(72),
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

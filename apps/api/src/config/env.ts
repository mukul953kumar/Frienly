import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1).optional(),
  COOKIE_NAME: z.string().default("frienly_session"),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  RESEND_API_KEY: z.string().optional().default(""),
  RESEND_FROM_EMAIL: z.string().default("Frienly <noreply@frienly.xyz>"),
  VAPID_PUBLIC_KEY: z.string().optional().default(""),
  VAPID_PRIVATE_KEY: z.string().optional().default(""),
  VAPID_SUBJECT: z.string().default("mailto:support@frienly.xyz"),
});

export const env = envSchema.parse(process.env);

export function getSessionCookieOptions() {
  const isCrossSiteHttps =
    env.NODE_ENV === "production" ||
    Boolean(process.env.RENDER) ||
    env.CORS_ORIGIN.includes("https://");
  return {
    httpOnly: true,
    secure: isCrossSiteHttps,
    sameSite: (isCrossSiteHttps ? "none" : "lax") as "none" | "lax",
    path: "/",
  };
}

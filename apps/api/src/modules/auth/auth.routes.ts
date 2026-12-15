import { Router, type Response } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { disconnectUserSockets } from "../../sockets/chat";
import { extractAvatarId } from "../../utils/avatars";
import {
  invalidateSessionTokenCache,
  invalidateUserSessionCache,
  requireAuth,
  type AuthenticatedRequest,
} from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import {
  changePasswordSchema,
  googleAuthSchema,
  loginSchema,
  registerSchema,
  sendOtpSchema,
  verifyOtpSchema,
} from "./auth.schema";
import {
  changeUserPassword,
  googleAuthUser,
  loginUser,
  registerUser,
  revokeSession,
  sendOtp,
  verifyOtp,
} from "./auth.service";

export const authRouter = Router();

const authStrictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
});

function setSessionCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });
}

authRouter.get("/config", (_req, res) => {
  res.json({ googleEnabled: Boolean(env.GOOGLE_CLIENT_ID) });
});

authRouter.post("/google", authStrictLimiter, validateBody(googleAuthSchema), async (req, res) => {
  const result = await googleAuthUser(req.body, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });
  if (result.needsOnboarding) {
    res.json(result);
    return;
  }
  setSessionCookie(res, result.session.rawToken, result.session.expiresAt);
  res.json({ needsOnboarding: false, user: result.user });
});

authRouter.post("/send-otp", authStrictLimiter, validateBody(sendOtpSchema), async (req, res) => {
  const result = await sendOtp(req.body.target, req.body.channel);
  res.json(result);
});

authRouter.post("/verify-otp", authStrictLimiter, validateBody(verifyOtpSchema), async (req, res) => {
  const result = await verifyOtp(req.body.target, req.body.channel, req.body.code);
  res.json(result);
});

authRouter.post("/register", authStrictLimiter, validateBody(registerSchema), async (req, res) => {
  const { user, session } = await registerUser(req.body, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });
  setSessionCookie(res, session.rawToken, session.expiresAt);
  res.status(201).json({ user });
});

authRouter.post("/login", authStrictLimiter, validateBody(loginSchema), async (req, res) => {
  const { user, session } = await loginUser(req.body, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });
  setSessionCookie(res, session.rawToken, session.expiresAt);
  res.json({ user });
});

authRouter.post("/logout", requireAuth, async (req: AuthenticatedRequest, res) => {
  const token = req.cookies?.[env.COOKIE_NAME];
  if (typeof token === "string") {
    invalidateSessionTokenCache(token);
  }
  if (req.auth) {
    disconnectUserSockets(req.auth.userId, req.auth.sessionId);
    await revokeSession(req.auth.sessionId);
  }
  res.clearCookie(env.COOKIE_NAME, { path: "/" });
  res.json({ loggedOut: true });
});

authRouter.post(
  "/change-password",
  requireAuth,
  authStrictLimiter,
  validateBody(changePasswordSchema),
  async (req: AuthenticatedRequest, res) => {
    const result = await changeUserPassword(
      req.auth!.userId,
      req.auth!.sessionId,
      req.body
    );
    invalidateUserSessionCache(req.auth!.userId);
    res.json(result);
  }
);

authRouter.get("/me", requireAuth, async (req: AuthenticatedRequest, res) => {
  const [user, notifications] = await Promise.all([
    prisma.user.findUnique({
      where: { id: req.auth!.userId },
      select: {
        id: true,
        email: true,
        phone: true,
        dob: true,
        role: true,
        status: true,
        isAdultVerified: true,
        profile: true,
        modes: true,
        preferences: true,
        photos: { orderBy: { position: "asc" } },
        interests: { include: { interest: true } },
        verification: {
          select: {
            emailVerified: true,
            phoneVerified: true,
            livenessStatus: true,
          },
        },
      },
    }),
    prisma.notification.findMany({
      where: { userId: req.auth!.userId },
      take: 15,
      orderBy: { createdAt: "desc" },
    }),
  ]);
  res.json({
    user: user
      ? { ...user, avatarId: extractAvatarId(user.photos), photos: [] }
      : null,
    notifications,
  });
});

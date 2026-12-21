import { Router, type Response } from "express";
import rateLimit from "express-rate-limit";
import { env, getSessionCookieOptions } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { disconnectUserSockets } from "../../sockets/chat";
import { extractAvatarId } from "../../utils/avatars";
import {
  extractSessionToken,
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
  resetPasswordSchema,
  sendEmailOtpSchema,
  verifyEmailOtpSchema,
  verifyRegisterOtpSchema,
} from "./auth.schema";
import {
  changeUserPassword,
  googleAuthUser,
  loginUser,
  registerUser,
  resetUserPasswordWithOtp,
  revokeSession,
  sendEmailVerificationOtp,
  verifyAuthenticatedUserEmail,
  verifyRegisterEmailOtp,
  verifyResetEmailOtp,
} from "./auth.service";

export const authRouter = Router();

const authStrictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
});

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
});

const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
});

const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

function setSessionCookie(res: Response, token: string, expiresAt: Date) {
  res.cookie(env.COOKIE_NAME, token, {
    ...getSessionCookieOptions(),
    expires: expiresAt,
  });
}

authRouter.get("/config", (_req, res) => {
  res.json({
    googleEnabled: Boolean(env.GOOGLE_CLIENT_ID),
    emailOtpRequired: Boolean(env.RESEND_API_KEY),
  });
});

authRouter.post(
  "/send-email-otp",
  otpSendLimiter,
  validateBody(sendEmailOtpSchema),
  async (req, res) => {
    const result = await sendEmailVerificationOtp(
      req.body.email,
      req.body.purpose
    );
    res.json(result);
  }
);

authRouter.post(
  "/verify-register-otp",
  otpVerifyLimiter,
  validateBody(verifyRegisterOtpSchema),
  async (req, res) => {
    const result = await verifyRegisterEmailOtp(req.body.email, req.body.code);
    res.json(result);
  }
);

authRouter.post(
  "/verify-reset-otp",
  otpVerifyLimiter,
  validateBody(verifyRegisterOtpSchema),
  async (req, res) => {
    const result = await verifyResetEmailOtp(req.body.email, req.body.code);
    res.json(result);
  }
);

authRouter.post(
  "/verify-email-otp",
  requireAuth,
  otpVerifyLimiter,
  validateBody(verifyEmailOtpSchema),
  async (req: AuthenticatedRequest, res) => {
    const result = await verifyAuthenticatedUserEmail(
      req.auth!.userId,
      req.body.code
    );
    res.json(result);
  }
);

authRouter.post(
  "/reset-password",
  otpVerifyLimiter,
  validateBody(resetPasswordSchema),
  async (req, res) => {
    const result = await resetUserPasswordWithOtp(req.body);
    disconnectUserSockets(result.userId);
    invalidateUserSessionCache(result.userId);
    res.json({ reset: true });
  }
);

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
  res.json({
    needsOnboarding: false,
    user: result.user,
    sessionToken: result.session.rawToken,
  });
});

authRouter.post("/register", registerLimiter, validateBody(registerSchema), async (req, res) => {
  const { user, session } = await registerUser(req.body, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });
  setSessionCookie(res, session.rawToken, session.expiresAt);
  res.status(201).json({ user, sessionToken: session.rawToken });
});

authRouter.post("/login", authStrictLimiter, validateBody(loginSchema), async (req, res) => {
  const { user, session } = await loginUser(req.body, {
    userAgent: req.get("user-agent"),
    ipAddress: req.ip,
  });
  setSessionCookie(res, session.rawToken, session.expiresAt);
  res.json({ user, sessionToken: session.rawToken });
});

authRouter.post("/logout", requireAuth, async (req: AuthenticatedRequest, res) => {
  const token = extractSessionToken(req);
  if (token) {
    invalidateSessionTokenCache(token);
  }
  if (req.auth) {
    disconnectUserSockets(req.auth.userId, req.auth.sessionId);
    await revokeSession(req.auth.sessionId);
  }
  res.clearCookie(env.COOKIE_NAME, getSessionCookieOptions());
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

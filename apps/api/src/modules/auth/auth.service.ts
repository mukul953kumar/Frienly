import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import {
  calculateAge,
  generateOtpCode,
  generateSessionToken,
  hashPassword,
  sha256,
  verifyPasswordFlexible,
} from "../../utils/crypto";
import { oppositeGenderPreference } from "../../utils/domain";
import { AppError } from "../../utils/errors";
import { sendOtpEmail, type EmailOtpPurpose } from "../../utils/mailer";

const OTP_TTL_MS = 10 * 60 * 1000;
const REGISTER_TOKEN_TTL_MS = 15 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const MAX_OTP_PER_WINDOW = 3;
const MAX_OTP_ATTEMPTS = 5;

function scopedOtpTarget(purpose: EmailOtpPurpose, email: string) {
  return `${purpose}:${email.trim().toLowerCase()}`;
}

export async function sendEmailVerificationOtp(
  rawEmail: string,
  purpose: EmailOtpPurpose
) {
  const email = rawEmail.trim().toLowerCase();
  const target = scopedOtpTarget(purpose, email);

  if (purpose === "REGISTER") {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(
        409,
        "ACCOUNT_EXISTS",
        "Account already registered. Please sign in."
      );
    }
  } else if (purpose === "RESET_PASSWORD") {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, status: true, deletedAt: true },
    });
    if (!user || user.deletedAt || user.status === "BANNED" || user.status === "SUSPENDED") {
      return {
        sent: true,
        cooldownSeconds: OTP_COOLDOWN_MS / 1000,
        expiresInSeconds: OTP_TTL_MS / 1000,
      };
    }
  }

  const now = Date.now();
  const recentRows = await prisma.otpCode.findMany({
    where: {
      target,
      channel: "EMAIL",
      createdAt: { gt: new Date(now - OTP_WINDOW_MS) },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, createdAt: true },
  });

  if (recentRows[0] && now - recentRows[0].createdAt.getTime() < OTP_COOLDOWN_MS) {
    throw new AppError(
      429,
      "OTP_COOLDOWN",
      "Wait 60 seconds before requesting another code"
    );
  }

  if (recentRows.length >= MAX_OTP_PER_WINDOW) {
    throw new AppError(
      429,
      "OTP_RATE_LIMIT",
      "Too many codes sent to this email. Try again in 15 minutes."
    );
  }

  const code = generateOtpCode();
  const expiresAt = new Date(now + OTP_TTL_MS);

  const created = await prisma.$transaction(async (tx) => {
    await tx.otpCode.updateMany({
      where: { target, channel: "EMAIL", consumedAt: null },
      data: { consumedAt: new Date() },
    });
    return tx.otpCode.create({
      data: {
        target,
        channel: "EMAIL",
        codeHash: sha256(code),
        expiresAt,
      },
      select: { id: true },
    });
  });

  try {
    await sendOtpEmail({ to: email, code, purpose });
  } catch (err) {
    await prisma.otpCode.delete({ where: { id: created.id } }).catch(() => {});
    throw err;
  }

  return {
    sent: true,
    cooldownSeconds: OTP_COOLDOWN_MS / 1000,
    expiresInSeconds: OTP_TTL_MS / 1000,
  };
}

export async function verifyScopedEmailOtp(
  rawEmail: string,
  purpose: EmailOtpPurpose,
  code: string
) {
  const target = scopedOtpTarget(purpose, rawEmail);
  const record = await prisma.otpCode.findFirst({
    where: { target, channel: "EMAIL", consumedAt: null },
    orderBy: { createdAt: "desc" },
  });

  if (!record || record.expiresAt <= new Date()) {
    throw new AppError(400, "OTP_EXPIRED", "Verification code is missing or expired");
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AppError(
      429,
      "OTP_LOCKED",
      "Too many invalid attempts. Request a new code."
    );
  }

  if (record.codeHash !== sha256(code)) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw new AppError(400, "OTP_INVALID", "Invalid verification code");
  }

  await prisma.otpCode.update({
    where: { id: record.id },
    data: { consumedAt: new Date() },
  });
}

async function issueScopedVerificationToken(
  email: string,
  otpPurpose: "REGISTER" | "RESET_PASSWORD",
  tokenPrefix: "REGISTER_TOKEN" | "RESET_TOKEN",
  code: string
) {
  await verifyScopedEmailOtp(email, otpPurpose, code);

  const verificationToken = generateSessionToken();
  const tokenTarget = `${tokenPrefix}:${email}`;
  await prisma.$transaction([
    prisma.otpCode.updateMany({
      where: { target: tokenTarget, channel: "EMAIL", consumedAt: null },
      data: { consumedAt: new Date() },
    }),
    prisma.otpCode.create({
      data: {
        target: tokenTarget,
        channel: "EMAIL",
        codeHash: sha256(verificationToken),
        expiresAt: new Date(Date.now() + REGISTER_TOKEN_TTL_MS),
      },
    }),
  ]);

  return { verified: true, verificationToken };
}

async function consumeScopedVerificationToken(
  email: string,
  tokenPrefix: "REGISTER_TOKEN" | "RESET_TOKEN",
  token: string
) {
  const tokenTarget = `${tokenPrefix}:${email}`;
  const record = await prisma.otpCode.findFirst({
    where: {
      target: tokenTarget,
      channel: "EMAIL",
      codeHash: sha256(token),
      consumedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });
  if (!record || record.expiresAt <= new Date()) {
    throw new AppError(
      400,
      "VERIFICATION_EXPIRED",
      "Email verification expired. Please request a new code."
    );
  }
  await prisma.otpCode.update({
    where: { id: record.id },
    data: { consumedAt: new Date() },
  });
}

export async function verifyRegisterEmailOtp(rawEmail: string, code: string) {
  const email = rawEmail.trim().toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(
      409,
      "ACCOUNT_EXISTS",
      "Account already registered. Please sign in."
    );
  }
  return issueScopedVerificationToken(email, "REGISTER", "REGISTER_TOKEN", code);
}

export async function verifyResetEmailOtp(rawEmail: string, code: string) {
  const email = rawEmail.trim().toLowerCase();
  return issueScopedVerificationToken(
    email,
    "RESET_PASSWORD",
    "RESET_TOKEN",
    code
  );
}

export async function createSession(
  userId: string,
  meta: { userAgent?: string; ipAddress?: string }
) {
  const rawToken = generateSessionToken();
  const expiresAt = new Date(
    Date.now() + env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  await prisma.deviceSession.create({
    data: {
      userId,
      tokenHash: sha256(rawToken),
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function registerUser(
  input: {
    email?: string;
    phone?: string;
    password: string;
    dob: string;
    displayName: string;
    gender: string;
    interestedIn?: string[];
    friendEnabled: boolean;
    datingEnabled: boolean;
    otpCode?: string;
    verificationToken?: string;
  },
  meta: { userAgent?: string; ipAddress?: string }
) {
  const dob = new Date(input.dob);
  const age = calculateAge(dob);
  if (age < 18 || age > 100) {
    throw new AppError(403, "AGE_RESTRICTED", "Users must be between 18 and 100");
  }

  const email = input.email?.trim().toLowerCase();
  const phone = input.phone?.trim();

  const existing = await prisma.user.findFirst({
    where: {
      OR: [
        ...(email ? [{ email }] : []),
        ...(phone ? [{ phone }] : []),
      ],
    },
  });

  if (existing) {
    throw new AppError(409, "ACCOUNT_EXISTS", "Account already registered");
  }

  let emailVerified = false;
  if (email) {
    if (input.verificationToken) {
      await consumeScopedVerificationToken(
        email,
        "REGISTER_TOKEN",
        input.verificationToken
      );
      emailVerified = true;
    } else if (input.otpCode) {
      await verifyScopedEmailOtp(email, "REGISTER", input.otpCode);
      emailVerified = true;
    } else if (env.NODE_ENV === "production" || env.RESEND_API_KEY) {
      throw new AppError(
        400,
        "EMAIL_OTP_REQUIRED",
        "Verify your email with the 6-digit code first"
      );
    }
  }

  const passwordHash = await hashPassword(input.password);
  const defaultPref = oppositeGenderPreference("Pending");
  const preferred = input.interestedIn?.length ? input.interestedIn : defaultPref;

  const user = await prisma.user.create({
    data: {
      email,
      phone,
      passwordHash,
      dob,
      isAdultVerified: true,
      profile: {
        create: {
          displayName: input.displayName,
          gender: "Pending",
        },
      },
      modes: {
        create: {
          friendEnabled: input.friendEnabled,
          datingEnabled: input.datingEnabled,
        },
      },
      preferences: {
        create: {
          friendInterestedIn: preferred,
          datingInterestedIn: preferred,
        },
      },
      verification: {
        create: {
          emailVerified,
          phoneVerified: false,
        },
      },
    },
    include: {
      profile: true,
      modes: true,
      preferences: true,
    },
  });

  const session = await createSession(user.id, meta);

  return {
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      profile: user.profile,
      modes: user.modes,
      preferences: user.preferences,
    },
    session,
  };
}

export async function loginUser(
  input: { target: string; password: string },
  meta: { userAgent?: string; ipAddress?: string }
) {
  const isEmail = input.target.includes("@");
  const normalized = isEmail
    ? input.target.trim().toLowerCase()
    : input.target.trim();

  const user = await prisma.user.findFirst({
    where: isEmail ? { email: normalized } : { phone: normalized },
    include: { profile: true, modes: true },
  });

  if (!user || user.deletedAt) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid credentials");
  }

  if (user.status === "SUSPENDED" || user.status === "BANNED") {
    throw new AppError(403, "ACCOUNT_RESTRICTED", "Account is suspended or banned");
  }

  if (!user.passwordHash) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Sign in with Google for this account"
    );
  }
  const ok = await verifyPasswordFlexible(input.password, user.passwordHash);
  if (!ok) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Incorrect email or password. Check for typos or use Forgot password."
    );
  }

  const session = await createSession(user.id, meta);

  return {
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      profile: user.profile,
      modes: user.modes,
    },
    session,
  };
}

export async function revokeSession(sessionId: string) {
  await prisma.deviceSession.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() },
  });
}

export async function verifyAuthenticatedUserEmail(
  userId: string,
  code: string
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, deletedAt: true },
  });
  if (!user || user.deletedAt || !user.email) {
    throw new AppError(400, "EMAIL_MISSING", "No email address on account");
  }

  await verifyScopedEmailOtp(user.email, "VERIFY", code);
  const verification = await prisma.verification.upsert({
    where: { userId },
    update: { emailVerified: true },
    create: { userId, emailVerified: true },
    select: { emailVerified: true, phoneVerified: true, livenessStatus: true },
  });

  return { verified: true, verification };
}

export async function resetUserPasswordWithOtp(input: {
  email: string;
  otpCode?: string;
  verificationToken?: string;
  newPassword: string;
}) {
  const email = input.email.trim().toLowerCase();
  if (input.verificationToken) {
    await consumeScopedVerificationToken(
      email,
      "RESET_TOKEN",
      input.verificationToken
    );
  } else if (input.otpCode) {
    await verifyScopedEmailOtp(email, "RESET_PASSWORD", input.otpCode);
  } else {
    throw new AppError(
      400,
      "EMAIL_OTP_REQUIRED",
      "Verify your email with the 6-digit code first"
    );
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, status: true, deletedAt: true },
  });
  if (!user || user.deletedAt) {
    throw new AppError(404, "USER_NOT_FOUND", "Account not found");
  }
  if (user.status === "SUSPENDED" || user.status === "BANNED") {
    throw new AppError(403, "ACCOUNT_RESTRICTED", "Account is suspended or banned");
  }

  const nextHash = await hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: nextHash },
    }),
    prisma.verification.upsert({
      where: { userId: user.id },
      update: { emailVerified: true },
      create: { userId: user.id, emailVerified: true },
    }),
    prisma.deviceSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return { reset: true, userId: user.id };
}

export async function changeUserPassword(
  userId: string,
  currentSessionId: string,
  input: { currentPassword?: string; newPassword: string }
) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, deletedAt: true },
  });
  if (!user || user.deletedAt) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }
  if (user.passwordHash) {
    if (!input.currentPassword) {
      throw new AppError(400, "CURRENT_PASSWORD_REQUIRED", "Enter current password");
    }
    const ok = await verifyPasswordFlexible(
      input.currentPassword,
      user.passwordHash
    );
    if (!ok) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Current password is incorrect");
    }
  }

  const nextHash = await hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash: nextHash },
    }),
    prisma.deviceSession.updateMany({
      where: { userId, id: { not: currentSessionId }, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
  return { updated: true };
}

interface GoogleTokenInfo {
  aud?: string;
  email?: string;
  email_verified?: string;
  name?: string;
  picture?: string;
}

export async function googleAuthUser(
  input: {
    idToken: string;
    dob?: string;
    displayName?: string;
    gender?: string;
    interestedIn?: string[];
    friendEnabled: boolean;
    datingEnabled: boolean;
    acceptTerms?: boolean;
  },
  meta: { userAgent?: string; ipAddress?: string }
) {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(
      503,
      "GOOGLE_NOT_CONFIGURED",
      "Google login is not configured on the server"
    );
  }

  const verifyRes = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(input.idToken)}`
  );
  if (!verifyRes.ok) {
    throw new AppError(401, "GOOGLE_TOKEN_INVALID", "Invalid Google credential");
  }

  const tokenInfo = (await verifyRes.json()) as GoogleTokenInfo;
  if (
    tokenInfo.aud !== env.GOOGLE_CLIENT_ID ||
    tokenInfo.email_verified !== "true" ||
    !tokenInfo.email
  ) {
    throw new AppError(401, "GOOGLE_TOKEN_INVALID", "Google email verification failed");
  }

  const email = tokenInfo.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email },
    include: { profile: true, modes: true, preferences: true },
  });

  if (existing) {
    if (existing.deletedAt) {
      throw new AppError(403, "ACCOUNT_DELETED", "Account no longer active");
    }
    if (existing.status === "SUSPENDED" || existing.status === "BANNED") {
      throw new AppError(403, "ACCOUNT_RESTRICTED", "Account is suspended or banned");
    }
    const session = await createSession(existing.id, meta);
    return {
      needsOnboarding: false as const,
      user: {
        id: existing.id,
        email: existing.email,
        phone: existing.phone,
        role: existing.role,
        profile: existing.profile,
        modes: existing.modes,
        preferences: existing.preferences,
      },
      session,
    };
  }

  if (!input.dob || !input.acceptTerms) {
    return {
      needsOnboarding: true as const,
      googleProfile: {
        email,
        name: tokenInfo.name ?? "",
        picture: tokenInfo.picture ?? "",
      },
    };
  }

  const dob = new Date(input.dob);
  const age = calculateAge(dob);
  if (age < 18 || age > 100) {
    throw new AppError(403, "AGE_RESTRICTED", "Users must be between 18 and 100");
  }

  const defaultPref = oppositeGenderPreference("Pending");
  const preferred = input.interestedIn?.length ? input.interestedIn : defaultPref;
  const created = await prisma.user.create({
    data: {
      email,
      dob,
      isAdultVerified: true,
      profile: {
        create: {
          displayName: input.displayName ?? (tokenInfo.name || "Member"),
          gender: "Pending",
        },
      },
      modes: {
        create: {
          friendEnabled: input.friendEnabled,
          datingEnabled: input.datingEnabled,
        },
      },
      preferences: {
        create: {
          friendInterestedIn: preferred,
          datingInterestedIn: preferred,
        },
      },
      verification: {
        create: { emailVerified: true },
      },
    },
    include: { profile: true, modes: true, preferences: true },
  });

  const session = await createSession(created.id, meta);
  return {
    needsOnboarding: false as const,
    user: {
      id: created.id,
      email: created.email,
      phone: created.phone,
      role: created.role,
      profile: created.profile,
      modes: created.modes,
      preferences: created.preferences,
    },
    session,
  };
}

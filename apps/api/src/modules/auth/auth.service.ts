import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import {
  calculateAge,
  generateSessionToken,
  hashPassword,
  sha256,
  verifyPassword,
} from "../../utils/crypto";
import { oppositeGenderPreference } from "../../utils/domain";
import { AppError } from "../../utils/errors";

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
          friendInterestedIn: defaultPref,
          datingInterestedIn: preferred,
        },
      },
      verification: {
        create: {
          emailVerified: false,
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
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid credentials");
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
    const ok = await verifyPassword(input.currentPassword, user.passwordHash);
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
          friendInterestedIn: defaultPref,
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

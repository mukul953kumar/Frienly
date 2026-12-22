import type { NextFunction, Request, Response } from "express";
import type { AdminRoleType } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import { sha256 } from "../utils/crypto";
import { AppError } from "../utils/errors";
import { touchUserActivity } from "../utils/presence";

export interface AuthenticatedRequest extends Request {
  auth?: {
    userId: string;
    sessionId: string;
    role: AdminRoleType;
  };
}

interface CachedSession {
  userId: string;
  sessionId: string;
  role: AdminRoleType;
  expiresAtMs: number;
  cachedUntilMs: number;
}

const SESSION_CACHE_TTL_MS = 15_000;
const sessionCache = new Map<string, CachedSession>();

export function invalidateUserSessionCache(userId: string) {
  for (const [key, entry] of sessionCache.entries()) {
    if (entry.userId === userId) {
      sessionCache.delete(key);
    }
  }
}

export function invalidateSessionTokenCache(rawToken: string) {
  sessionCache.delete(sha256(rawToken));
}

export function extractSessionToken(req: Request): string | null {
  const cookieToken = req.cookies?.[env.COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return null;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) {
  const token = extractSessionToken(req);
  if (!token) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  const tokenHash = sha256(token);
  const nowMs = Date.now();
  const cached = sessionCache.get(tokenHash);
  if (cached && cached.cachedUntilMs > nowMs && cached.expiresAtMs > nowMs) {
    req.auth = {
      userId: cached.userId,
      sessionId: cached.sessionId,
      role: cached.role,
    };
    touchUserActivity(cached.userId);
    next();
    return;
  }

  const session = await prisma.deviceSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: { id: true, status: true, role: true, deletedAt: true },
      },
    },
  });

  if (
    !session ||
    session.revokedAt ||
    session.expiresAt.getTime() <= nowMs ||
    session.user.deletedAt
  ) {
    sessionCache.delete(tokenHash);
    throw new AppError(401, "SESSION_INVALID", "Session expired or revoked");
  }

  if (session.user.status === "SUSPENDED" || session.user.status === "BANNED") {
    sessionCache.delete(tokenHash);
    throw new AppError(403, "ACCOUNT_RESTRICTED", "Account is not active");
  }

  if (sessionCache.size > 2000) {
    for (const [key, entry] of sessionCache.entries()) {
      if (entry.cachedUntilMs <= nowMs || entry.expiresAtMs <= nowMs) {
        sessionCache.delete(key);
      }
    }
  }

  sessionCache.set(tokenHash, {
    userId: session.user.id,
    sessionId: session.id,
    role: session.user.role,
    expiresAtMs: session.expiresAt.getTime(),
    cachedUntilMs: nowMs + SESSION_CACHE_TTL_MS,
  });

  req.auth = {
    userId: session.user.id,
    sessionId: session.id,
    role: session.user.role,
  };
  touchUserActivity(session.user.id);
  next();
}

export function requireRole(...allowedRoles: AdminRoleType[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.auth || !allowedRoles.includes(req.auth.role)) {
      throw new AppError(403, "FORBIDDEN", "Insufficient permissions");
    }
    next();
  };
}

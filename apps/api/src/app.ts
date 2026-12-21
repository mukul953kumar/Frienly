import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import type { Server as SocketServer } from "socket.io";
import { env } from "./config/env";
import { adminRouter } from "./modules/admin/admin.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { createDatingRouter } from "./modules/dating/dating.routes";
import { discoveryRouter } from "./modules/discovery/discovery.routes";
import { createFriendsRouter } from "./modules/friends/friends.routes";
import { createMessagesRouter } from "./modules/messages/messages.routes";
import { notificationsRouter } from "./modules/notifications/notifications.routes";
import { profilesRouter } from "./modules/profiles/profiles.routes";
import { safetyRouter } from "./modules/safety/safety.routes";
import { verificationRouter } from "./modules/verification/verification.routes";
import { errorHandler } from "./utils/errors";

export function createApp(getIo: () => SocketServer | null = () => null) {
  const app = express();
  const allowedOrigins = env.CORS_ORIGIN.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );
  app.use((req, res, next) => {
    const method = req.method.toUpperCase();
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      const origin = req.get("origin");
      if (origin && !allowedOrigins.includes(origin)) {
        res.status(403).json({
          error: { code: "ORIGIN_FORBIDDEN", message: "Origin not allowed" },
        });
        return;
      }
    }
    next();
  });
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.json({ ok: true, service: "frienly-api" });
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const verificationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const messageLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const safetyLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use(
    "/api/v1/verification",
    verificationLimiter,
    express.json({ limit: "1.2mb" }),
    verificationRouter
  );

  app.use(express.json({ limit: "100kb" }));

  app.use("/api/v1/auth", apiLimiter, authRouter);
  app.use("/api/v1/profiles", apiLimiter, profilesRouter);
  app.use("/api/v1/friends", apiLimiter, createFriendsRouter(getIo));
  app.use("/api/v1/dating", apiLimiter, createDatingRouter(getIo));
  app.use("/api/v1/conversations", messageLimiter, createMessagesRouter(getIo));
  app.use("/api/v1/notifications", apiLimiter, notificationsRouter);
  app.use("/api/v1/admin", apiLimiter, adminRouter);
  app.use("/api/v1/blocks", safetyLimiter);
  app.use("/api/v1/reports", safetyLimiter);
  app.use("/api/v1", apiLimiter, discoveryRouter);
  app.use("/api/v1", apiLimiter, safetyRouter);

  app.use((_req, res) => {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "Route not found" },
    });
  });

  app.use(errorHandler);

  return app;
}

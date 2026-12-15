import dns from "node:dns";
import http from "node:http";
import type { Server as SocketServer } from "socket.io";
import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import { cleanupOrphanConversations } from "./modules/messages/messages.routes";
import { attachChatSocket } from "./sockets/chat";

dns.setDefaultResultOrder("ipv4first");

let io: SocketServer | null = null;
const app = createApp(() => io);
const httpServer = http.createServer(app);
io = attachChatSocket(httpServer);
let cleanupTimer: ReturnType<typeof setInterval> | null = null;

httpServer.listen(env.PORT, () => {
  console.info(`friendzy-api listening on http://localhost:${env.PORT}`);
  void prisma
    .$connect()
    .then(() => cleanupOrphanConversations())
    .catch((err) => {
      console.error("Initial database warmup failed:", err);
    });
  cleanupTimer = setInterval(() => {
    void cleanupOrphanConversations().catch(() => {});
  }, 6 * 60 * 60 * 1000);
  cleanupTimer.unref();
});

async function shutdown() {
  if (cleanupTimer) clearInterval(cleanupTimer);
  io?.close();
  httpServer.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

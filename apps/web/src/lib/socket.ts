import { io, type Socket } from "socket.io-client";
import { getStoredSessionToken } from "./api";

const SOCKET_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1"
).replace(/\/api\/v1$/, "");

let socketInstance: Socket | null = null;

export function getChatSocket() {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, {
      withCredentials: true,
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      auth: (cb) => {
        cb({ token: getStoredSessionToken() });
      },
    });
  }
  return socketInstance;
}

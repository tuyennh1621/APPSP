import type { Server as HttpServer } from "http";
import { Server } from "socket.io";

let io: Server | null = null;

export const courtRoom = (courtId: string, date: string) => `court:${courtId}:${date}`;

export function initSocket(server: HttpServer) {
  io = new Server(server, { cors: { origin: "*" } });
  io.on("connection", (socket) => {
    // App mở màn hình lịch sân -> join room; rời màn hình -> leave
    socket.on("court:join", ({ courtId, date }) => socket.join(courtRoom(courtId, date)));
    socket.on("court:leave", ({ courtId, date }) => socket.leave(courtRoom(courtId, date)));
  });
  return io;
}

/** Báo cho các app đang xem lịch sân này tải lại availability. */
export function emitCourtUpdated(courtId: string, date: string) {
  io?.to(courtRoom(courtId, date)).emit("court:updated", { courtId, date });
}

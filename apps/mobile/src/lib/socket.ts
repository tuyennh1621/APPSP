import { io, type Socket } from 'socket.io-client';

import { API_URL } from './config';

let socket: Socket | null = null;

/** Một kết nối Socket.IO dùng chung cho cả app, tự kết nối lại khi rớt mạng. */
export function getSocket(): Socket {
  socket ??= io(API_URL, { transports: ['websocket'], reconnection: true });
  return socket;
}

/**
 * Theo dõi lịch của các sân con trong một ngày: khi có người đặt/hủy, server phát "court:updated"
 * và app tải lại lịch trống. Trả về hàm hủy theo dõi.
 */
export function watchCourts(courtIds: string[], date: string, onUpdate: (courtId: string) => void) {
  const s = getSocket();
  const join = () => courtIds.forEach((courtId) => s.emit('court:join', { courtId, date }));
  const handler = (e: { courtId: string; date: string }) => {
    if (e.date === date && courtIds.includes(e.courtId)) onUpdate(e.courtId);
  };
  join();
  s.on('connect', join); // vào lại phòng sau khi kết nối lại
  s.on('court:updated', handler);
  return () => {
    courtIds.forEach((courtId) => s.emit('court:leave', { courtId, date }));
    s.off('connect', join);
    s.off('court:updated', handler);
  };
}

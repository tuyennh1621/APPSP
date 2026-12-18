import { Types } from "mongoose";
import type { NotificationDto, NotificationType } from "@booking-sport/shared";
import { UserModel } from "../users/user.model";
import { NotificationModel } from "./notification.model";

type Payload = {
  type: NotificationType;
  title: string;
  body: string;
  data?: { bookingId?: string; venueId?: string };
};

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

/**
 * Gửi thông báo: lưu vào DB (hiện trong app, kể cả bản web) và đẩy push qua Expo
 * tới các điện thoại đã đăng ký. Lỗi push không làm hỏng thao tác chính.
 */
export async function notify(userIds: (string | Types.ObjectId)[], payload: Payload) {
  const ids = [...new Set(userIds.map(String))];
  if (!ids.length) return;
  try {
    await NotificationModel.insertMany(ids.map((userId) => ({ userId, ...payload, data: payload.data ?? {} })));
    await sendPush(ids, payload);
  } catch (err) {
    console.error("notify failed", err);
  }
}

async function sendPush(userIds: string[], payload: Payload) {
  const users = await UserModel.find({ _id: { $in: userIds } }, { pushTokens: 1 }).lean();
  const tokens = users.flatMap((u) => (u as { pushTokens?: string[] }).pushTokens ?? []);
  if (!tokens.length) return;

  const messages = tokens.map((to) => ({
    to,
    title: payload.title,
    body: payload.body,
    data: { type: payload.type, ...payload.data },
    sound: "default",
    channelId: "default",
  }));

  // Expo nhận tối đa 100 tin mỗi lần gọi
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(batch),
    });
    if (!res.ok) {
      console.error("Expo push HTTP", res.status);
      continue;
    }
    const json = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
    // Gỡ token của máy đã gỡ app
    const dead = (json.data ?? [])
      .map((r, idx) => (r.status === "error" && r.details?.error === "DeviceNotRegistered" ? batch[idx].to : null))
      .filter((t): t is string => !!t);
    if (dead.length) await UserModel.updateMany({}, { $pull: { pushTokens: { $in: dead } } });
  }
}

function toDto(n: {
  _id: Types.ObjectId;
  type: string;
  title: string;
  body: string;
  data?: { bookingId?: string | null; venueId?: string | null } | null;
  readAt?: Date | null;
  createdAt: Date;
}): NotificationDto {
  return {
    id: String(n._id),
    type: n.type as NotificationType,
    title: n.title,
    body: n.body,
    data: { bookingId: n.data?.bookingId ?? undefined, venueId: n.data?.venueId ?? undefined },
    read: !!n.readAt,
    createdAt: new Date(n.createdAt).toISOString(),
  };
}

export async function listNotifications(userId: string, page: number, limit: number) {
  const [items, total, unread] = await Promise.all([
    NotificationModel.find({ userId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    NotificationModel.countDocuments({ userId }),
    NotificationModel.countDocuments({ userId, readAt: null }),
  ]);
  return { items: items.map((n) => toDto(n as never)), total, unread, page, limit };
}

export async function unreadCount(userId: string) {
  return NotificationModel.countDocuments({ userId, readAt: null });
}

export async function markRead(userId: string, ids?: string[]) {
  const filter: Record<string, unknown> = { userId, readAt: null };
  if (ids?.length) filter._id = { $in: ids };
  await NotificationModel.updateMany(filter, { $set: { readAt: new Date() } });
}

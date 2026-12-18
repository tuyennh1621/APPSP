import { Schema, model, InferSchemaType, HydratedDocument } from "mongoose";
import type { PublicUser } from "@booking-sport/shared";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true }, // chuẩn hóa 0xxxxxxxxx
    email: { type: String, lowercase: true, trim: true, sparse: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: String,
    role: { type: String, enum: ["customer", "owner", "admin"], default: "customer" },
    status: { type: String, enum: ["active", "blocked"], default: "active" },
    // Tăng lên khi đăng xuất tất cả / đổi mật khẩu / bị khóa -> mọi refresh token cũ mất hiệu lực
    tokenVersion: { type: Number, default: 0, select: false },
    fcmTokens: { type: [String], default: [], select: false },
    /** Expo push token của các điện thoại đã đăng nhập */
    pushTokens: { type: [String], default: [], select: false, index: true },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

export type User = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<User>;
export const UserModel = model("User", userSchema);

export function toPublicUser(u: UserDoc | (User & { _id: unknown })): PublicUser {
  return {
    id: String(u._id),
    name: u.name,
    phone: u.phone,
    email: u.email ?? undefined,
    avatarUrl: u.avatarUrl ?? undefined,
    role: u.role as PublicUser["role"],
    status: u.status as PublicUser["status"],
  };
}

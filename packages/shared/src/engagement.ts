import { z } from "zod";

// ---------- Đánh giá ----------

export const ReviewInputSchema = z.object({
  rating: z.number().int().min(1, "Chọn từ 1 đến 5 sao").max(5, "Chọn từ 1 đến 5 sao"),
  comment: z.string().trim().max(1000, "Nhận xét tối đa 1000 ký tự").optional(),
});
export type ReviewInput = z.infer<typeof ReviewInputSchema>;

export const ReviewReplySchema = z.object({
  text: z.string().trim().min(1, "Nhập nội dung phản hồi").max(1000, "Phản hồi tối đa 1000 ký tự"),
});

export interface ReviewDto {
  id: string;
  venueId: string;
  rating: number;
  comment?: string;
  /** Tên người đánh giá, rút gọn để bảo vệ thông tin cá nhân (vd. "Tuyến N.") */
  authorName: string;
  courtName?: string;
  createdAt: string;
  reply?: { text: string; createdAt: string };
  /** Người xem có quyền phản hồi (chủ sân/admin) và chưa phản hồi */
  canReply: boolean;
}

export interface ReviewSummary {
  ratingAvg: number;
  ratingCount: number;
  /** Số đánh giá theo số sao: index 0 = 1 sao ... index 4 = 5 sao */
  distribution: [number, number, number, number, number];
}

/** "Nguyễn Văn Tuyến" -> "Tuyến N." */
export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? "Khách";
  return `${parts[parts.length - 1]} ${parts[0][0].toUpperCase()}.`;
}

// ---------- Thông báo ----------

export const NotificationType = z.enum([
  "booking_created",
  "booking_confirmed",
  "booking_cancelled",
  "venue_approved",
  "review_created",
]);
export type NotificationType = z.infer<typeof NotificationType>;

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: { bookingId?: string; venueId?: string };
  read: boolean;
  createdAt: string;
}

export const PushTokenSchema = z.object({
  token: z.string().regex(/^(Expo|Exponent)PushToken\[.+\]$/, "Push token không hợp lệ"),
});

export const MarkReadSchema = z.object({
  ids: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).max(100).optional(),
});

// ---------- Upload ảnh ----------

export interface UploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
}

/** Chỉ nhận ảnh đã upload lên Cloudinary của app. */
export const CloudinaryImageUrl = z
  .string()
  .url("Link ảnh không hợp lệ")
  .regex(/^https:\/\/res\.cloudinary\.com\//, "Ảnh phải được tải lên qua app");

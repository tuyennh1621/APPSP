import { z } from "zod";

export const UserRole = z.enum(["customer", "owner", "admin"]);
export type UserRole = z.infer<typeof UserRole>;

export const BookingStatus = z.enum(["pending", "confirmed", "cancelled", "completed"]);
export type BookingStatus = z.infer<typeof BookingStatus>;

export const PaymentStatus = z.enum(["pending", "succeeded", "failed", "refunded"]);
export type PaymentStatus = z.infer<typeof PaymentStatus>;

/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD (lưu chuỗi để tránh lệch UTC). */
export const DateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date phải có dạng YYYY-MM-DD");

/** Giờ bắt đầu slot, dạng HH:mm. */
export const SlotString = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "slot phải có dạng HH:mm");

export const CreateBookingSchema = z.object({
  courtId: z.string().length(24),
  date: DateString,
  slots: z.array(SlotString).min(1).max(12),
  promotionCode: z.string().optional(),
});
export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

export interface AvailabilitySlot {
  /** Giờ bắt đầu HH:mm */
  slot: string;
  /** Giờ kết thúc HH:mm */
  end: string;
  price: number;
  available: boolean;
}

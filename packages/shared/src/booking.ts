import { z } from "zod";
import { BookingStatus, DateString, SlotString } from "./common";
import { ObjectIdString } from "./venue";

export const PaymentMethod = z.enum(["pay_at_venue", "online"]);
export type PaymentMethod = z.infer<typeof PaymentMethod>;

export const CreateBookingSchema = z.object({
  courtId: ObjectIdString,
  date: DateString,
  slots: z.array(SlotString).min(1, "Chọn ít nhất một khung giờ").max(12, "Tối đa 12 khung giờ mỗi lần đặt"),
  paymentMethod: PaymentMethod.default("pay_at_venue"),
  note: z.string().trim().max(300, "Ghi chú tối đa 300 ký tự").optional(),
  promotionCode: z.string().trim().toUpperCase().max(20).optional(),
});
export type CreateBookingInput = z.infer<typeof CreateBookingSchema>;

export const CancelBookingSchema = z.object({
  reason: z.string().trim().max(300, "Lý do tối đa 300 ký tự").optional(),
});

export const MyBookingsQuery = z.object({
  scope: z.enum(["upcoming", "past", "all"]).default("upcoming"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const OwnerBookingsQuery = z.object({
  venueId: ObjectIdString.optional(),
  date: DateString.optional(),
  status: BookingStatus.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  cancelled: "Đã hủy",
  completed: "Đã chơi",
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  pay_at_venue: "Trả tại sân",
  online: "Thanh toán online",
};

export interface BookingDto {
  id: string;
  code: string;
  status: BookingStatus;
  paymentMethod: PaymentMethod;
  date: string;
  startTime: string;
  endTime: string;
  slots: string[];
  totalPrice: number;
  discount: number;
  finalPrice: number;
  promotionCode?: string;
  note?: string;
  venue: { id: string; name: string; address: string; phone?: string };
  court: { id: string; name: string; sportName?: string };
  /** Chỉ có khi chủ sân/admin xem */
  customer?: { id: string; name: string; phone: string };
  cancelReason?: string;
  cancelledBy?: "customer" | "owner" | "system";
  createdAt: string;
  /** Giờ chơi đã bắt đầu */
  started: boolean;
  /** Người đang xem có được hủy không */
  canCancel: boolean;
  /** Người đang xem có được xác nhận không (chủ sân/admin, booking đang chờ) */
  canConfirm: boolean;
  /** Người đặt có thể đánh giá (đã chơi xong, chưa đánh giá) */
  canReview: boolean;
  /** Số sao đã đánh giá, nếu có */
  reviewRating?: number;
}

/** Các slot phải liền nhau: giờ kết thúc slot trước = giờ bắt đầu slot sau. */
export function areContiguous(ranges: { start: string; end: string }[]): boolean {
  const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
  return sorted.every((r, i) => i === 0 || sorted[i - 1].end === r.start);
}

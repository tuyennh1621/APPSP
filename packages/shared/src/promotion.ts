import { z } from "zod";
import { DateString, SlotString } from "./common";
import { ObjectIdString } from "./venue";

export const PromotionType = z.enum(["percent", "fixed"]);
export type PromotionType = z.infer<typeof PromotionType>;

export const PromoCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{3,20}$/, "Mã gồm 3–20 ký tự: chữ không dấu, số, - hoặc _");

const PromotionBase = z.object({
  code: PromoCode,
  name: z.string().trim().min(3, "Tên chương trình tối thiểu 3 ký tự").max(100),
  type: PromotionType,
  value: z.number().positive("Giá trị phải lớn hơn 0"),
  /** Giảm tối đa (VND), chỉ dùng cho loại % */
  maxDiscount: z.number().int().positive().optional(),
  /** Đơn tối thiểu (VND) */
  minOrder: z.number().int().min(0).default(0),
  /** Bỏ trống: áp dụng mọi sân (chỉ admin) */
  venueId: ObjectIdString.optional(),
  startsAt: DateString,
  endsAt: DateString,
  /** Tổng số lượt dùng tối đa; bỏ trống = không giới hạn */
  usageLimit: z.number().int().positive().optional(),
  /** Số lượt mỗi khách được dùng */
  perUserLimit: z.number().int().positive().default(1),
});

export const CreatePromotionSchema = PromotionBase.superRefine((p, ctx) => {
  if (p.type === "percent" && p.value > 100) {
    ctx.addIssue({ code: "custom", path: ["value"], message: "Giảm theo % tối đa 100" });
  }
  if (p.type === "fixed" && !Number.isInteger(p.value)) {
    ctx.addIssue({ code: "custom", path: ["value"], message: "Số tiền giảm phải là số nguyên" });
  }
  if (p.endsAt < p.startsAt) {
    ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Ngày kết thúc phải sau ngày bắt đầu" });
  }
});
export type CreatePromotionInput = z.infer<typeof CreatePromotionSchema>;

export const UpdatePromotionSchema = z.object({
  name: z.string().trim().min(3).max(100).optional(),
  endsAt: DateString.optional(),
  usageLimit: z.number().int().positive().nullable().optional(),
  active: z.boolean().optional(),
});

export const PreviewPromotionSchema = z.object({
  code: PromoCode,
  courtId: ObjectIdString,
  date: DateString,
  slots: z.array(SlotString).min(1).max(12),
});

export interface PromotionDto {
  id: string;
  code: string;
  name: string;
  type: PromotionType;
  value: number;
  maxDiscount?: number;
  minOrder: number;
  venue?: { id: string; name: string };
  startsAt: string;
  endsAt: string;
  usageLimit?: number;
  perUserLimit: number;
  usedCount: number;
  active: boolean;
  /** Trạng thái tính theo ngày hôm nay */
  state: "scheduled" | "running" | "ended" | "exhausted" | "disabled";
}

export interface PromotionPreview {
  code: string;
  name: string;
  totalPrice: number;
  discount: number;
  finalPrice: number;
}

/** Số tiền giảm cho một đơn: làm tròn xuống tới 1.000đ với loại %, không vượt quá tổng đơn. */
export function computeDiscount(
  promo: { type: PromotionType; value: number; maxDiscount?: number | null },
  total: number
): number {
  let discount = promo.type === "percent" ? Math.floor((total * promo.value) / 100 / 1000) * 1000 : promo.value;
  if (promo.maxDiscount) discount = Math.min(discount, promo.maxDiscount);
  return Math.max(0, Math.min(discount, total));
}

export function describePromotion(p: Pick<PromotionDto, "type" | "value" | "maxDiscount" | "minOrder">): string {
  const vnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;
  const main = p.type === "percent" ? `Giảm ${p.value}%` : `Giảm ${vnd(p.value)}`;
  const cap = p.type === "percent" && p.maxDiscount ? `, tối đa ${vnd(p.maxDiscount)}` : "";
  const min = p.minOrder ? ` cho đơn từ ${vnd(p.minOrder)}` : "";
  return `${main}${cap}${min}`;
}

// ---------- Báo cáo ----------

export const ReportQuery = z
  .object({
    from: DateString,
    to: DateString,
    venueId: ObjectIdString.optional(),
  })
  .refine((q) => q.from <= q.to, { message: "Ngày bắt đầu phải trước ngày kết thúc", path: ["to"] })
  .refine((q) => (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000 <= 92, {
    message: "Khoảng thời gian tối đa 92 ngày",
    path: ["to"],
  });
export type ReportQuery = z.infer<typeof ReportQuery>;

export interface RevenueReport {
  from: string;
  to: string;
  totals: {
    /** Doanh thu từ lượt đặt đã xác nhận (kể cả đã chơi) */
    revenue: number;
    /** Doanh thu dự kiến từ lượt đang chờ xác nhận */
    pendingRevenue: number;
    discount: number;
    bookings: number;
    confirmed: number;
    pending: number;
    cancelled: number;
    /** Tỉ lệ hủy trên tổng lượt đặt (0–1) */
    cancelRate: number;
    /** Số giờ đã bán (lượt đã xác nhận) */
    hoursBooked: number;
    /** Tỉ lệ lấp đầy: số khung đã bán / số khung mở bán (0–1) */
    occupancy: number;
  };
  byDay: { date: string; revenue: number; bookings: number }[];
  byVenue: { venueId: string; name: string; revenue: number; bookings: number; occupancy: number }[];
  byCourt: { courtId: string; name: string; venueName: string; revenue: number; bookings: number }[];
  /** Số lượt đặt (đã xác nhận) theo giờ bắt đầu, 0–23 */
  byHour: number[];
}

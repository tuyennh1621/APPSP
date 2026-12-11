import { z } from "zod";

/** Giờ dạng HH:mm; cho phép "24:00" làm giờ kết thúc (sân mở tới nửa đêm). */
export const TimeHHmm = z
  .string()
  .regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, "Giờ phải có dạng HH:mm, ví dụ 17:30");

export const ObjectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, "ID không hợp lệ");

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// ---------- Sports ----------

export const SportInputSchema = z.object({
  name: z.string().trim().min(2, "Tên môn tối thiểu 2 ký tự").max(50),
  icon: z.string().trim().max(50).optional(),
});

export interface SportDto {
  id: string;
  name: string;
  icon?: string;
}

// ---------- Venues ----------

export const VenueStatus = z.enum(["pending", "active", "hidden"]);
export type VenueStatus = z.infer<typeof VenueStatus>;

const VenueBase = z.object({
  name: z.string().trim().min(3, "Tên sân tối thiểu 3 ký tự").max(120),
  address: z.string().trim().min(5, "Địa chỉ quá ngắn").max(250),
  description: z.string().trim().max(2000).optional(),
  phone: z.string().trim().max(20).optional(),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  sportIds: z.array(ObjectIdString).max(20).default([]),
  images: z.array(z.string().url("Link ảnh không hợp lệ")).max(10).default([]),
  openTime: TimeHHmm.default("05:00"),
  closeTime: TimeHHmm.default("23:00"),
});

export const CreateVenueSchema = VenueBase.refine((v) => toMinutes(v.openTime) < toMinutes(v.closeTime), {
  message: "Giờ mở cửa phải trước giờ đóng cửa",
  path: ["closeTime"],
});
export type CreateVenueInput = z.infer<typeof CreateVenueSchema>;

export const UpdateVenueSchema = VenueBase.partial().refine(
  (v) => !v.openTime || !v.closeTime || toMinutes(v.openTime) < toMinutes(v.closeTime),
  { message: "Giờ mở cửa phải trước giờ đóng cửa", path: ["closeTime"] }
);
export type UpdateVenueInput = z.infer<typeof UpdateVenueSchema>;

export const VenueStatusSchema = z.object({ status: VenueStatus });

export const VenueListQuery = z.object({
  q: z.string().trim().max(100).optional(),
  sportId: ObjectIdString.optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(1).max(100).default(20),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type VenueListQuery = z.infer<typeof VenueListQuery>;

export interface VenueSummary {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  image?: string;
  sports: SportDto[];
  openTime: string;
  closeTime: string;
  ratingAvg: number;
  ratingCount: number;
  courtCount: number;
  /** Giá thấp nhất mỗi slot trong mọi bảng giá của sân, null nếu chưa có bảng giá */
  minPrice: number | null;
  /** Khoảng cách (mét), chỉ có khi tìm theo vị trí */
  distanceM?: number;
  status: VenueStatus;
}

export interface CourtDto {
  id: string;
  venueId: string;
  name: string;
  sport: SportDto | null;
  status: "active" | "maintenance";
}

export interface VenueDetail extends VenueSummary {
  description?: string;
  phone?: string;
  images: string[];
  ownerId: string;
  courts: CourtDto[];
}

// ---------- Courts ----------

export const CourtInputSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên sân con").max(60),
  sportId: ObjectIdString,
  status: z.enum(["active", "maintenance"]).default("active"),
});
export const UpdateCourtSchema = CourtInputSchema.partial();

// ---------- Pricing ----------

export const PricingRuleInputSchema = z
  .object({
    daysOfWeek: z
      .array(z.number().int().min(0).max(6))
      .min(1, "Chọn ít nhất một ngày")
      .transform((d) => [...new Set(d)].sort()),
    startTime: TimeHHmm,
    endTime: TimeHHmm,
    slotMinutes: z.union([z.literal(30), z.literal(60), z.literal(90), z.literal(120)]).default(60),
    price: z.number().int("Giá phải là số nguyên").min(0, "Giá không được âm").max(100_000_000),
  })
  .superRefine((r, ctx) => {
    const start = toMinutes(r.startTime);
    const end = toMinutes(r.endTime);
    if (start >= end) {
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "Giờ kết thúc phải sau giờ bắt đầu" });
    } else if ((end - start) % r.slotMinutes !== 0) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: `Khung ${r.startTime}–${r.endTime} không chia hết cho slot ${r.slotMinutes} phút`,
      });
    }
  });
export type PricingRuleInput = z.infer<typeof PricingRuleInputSchema>;

const DAY_LABEL = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

/** Tìm các cặp khung giờ chồng nhau trong cùng một ngày. Trả về danh sách mô tả lỗi. */
export function findPricingConflicts(
  rules: Pick<PricingRuleInput, "daysOfWeek" | "startTime" | "endTime">[]
): string[] {
  const conflicts: string[] = [];
  for (let i = 0; i < rules.length; i++) {
    for (let j = i + 1; j < rules.length; j++) {
      const a = rules[i];
      const b = rules[j];
      const sharedDays = a.daysOfWeek.filter((d) => b.daysOfWeek.includes(d));
      if (!sharedDays.length) continue;
      const overlap =
        toMinutes(a.startTime) < toMinutes(b.endTime) && toMinutes(b.startTime) < toMinutes(a.endTime);
      if (overlap) {
        conflicts.push(
          `${a.startTime}–${a.endTime} trùng ${b.startTime}–${b.endTime} vào ${sharedDays
            .map((d) => DAY_LABEL[d])
            .join(", ")}`
        );
      }
    }
  }
  return conflicts;
}

export const PricingRulesSchema = z
  .object({ rules: z.array(PricingRuleInputSchema).max(50, "Tối đa 50 khung giá") })
  .superRefine((v, ctx) => {
    for (const message of findPricingConflicts(v.rules)) {
      ctx.addIssue({ code: "custom", path: ["rules"], message: `Khung giá chồng nhau: ${message}` });
    }
  });

export interface PricingRuleDto extends PricingRuleInput {
  id: string;
  courtId: string;
}

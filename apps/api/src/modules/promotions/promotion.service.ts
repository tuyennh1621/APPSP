import type { ClientSession, Types } from "mongoose";
import {
  computeDiscount,
  type CreatePromotionInput,
  type PromotionDto,
  type PromotionType,
} from "@booking-sport/shared";
import type { AuthUser } from "../../middleware/auth";
import { ConflictError, HttpError, NotFoundError } from "../../utils/errors";
import { vnNow } from "../../utils/time";
import { BookingModel } from "../bookings/booking.model";
import { VenueModel } from "../venues/venue.model";
import { PromotionModel } from "./promotion.model";

type PromoDoc = {
  _id: Types.ObjectId;
  code: string;
  name: string;
  type: PromotionType;
  value: number;
  maxDiscount?: number | null;
  minOrder: number;
  venueId?: Types.ObjectId | null;
  startsAt: string;
  endsAt: string;
  usageLimit?: number | null;
  perUserLimit: number;
  usedCount: number;
  active: boolean;
};

export function promotionState(p: Pick<PromoDoc, "active" | "startsAt" | "endsAt" | "usageLimit" | "usedCount">, today = vnNow().date) {
  if (!p.active) return "disabled" as const;
  if (today < p.startsAt) return "scheduled" as const;
  if (today > p.endsAt) return "ended" as const;
  if (p.usageLimit && p.usedCount >= p.usageLimit) return "exhausted" as const;
  return "running" as const;
}

const STATE_MESSAGE = {
  disabled: "Mã khuyến mãi đã bị tắt",
  scheduled: "Mã khuyến mãi chưa tới ngày áp dụng",
  ended: "Mã khuyến mãi đã hết hạn",
  exhausted: "Mã khuyến mãi đã hết lượt sử dụng",
} as const;

/**
 * Kiểm tra mã cho một đơn và tính số tiền giảm. Ném lỗi với lý do dễ hiểu nếu không dùng được.
 * (Chưa trừ lượt; trừ lượt trong transaction lúc đặt sân bằng reservePromotionUse.)
 */
export async function evaluatePromotion(code: string, userId: string, venueId: Types.ObjectId | string, total: number) {
  const promo = (await PromotionModel.findOne({ code: code.toUpperCase() }).lean()) as PromoDoc | null;
  if (!promo) throw new HttpError(400, "Mã khuyến mãi không tồn tại");
  const state = promotionState(promo);
  if (state !== "running") throw new HttpError(400, STATE_MESSAGE[state]);
  if (promo.venueId && String(promo.venueId) !== String(venueId)) {
    throw new HttpError(400, "Mã khuyến mãi không áp dụng cho sân này");
  }
  if (total < promo.minOrder) {
    throw new HttpError(400, `Đơn tối thiểu ${promo.minOrder.toLocaleString("vi-VN")}đ để dùng mã này`);
  }
  const used = await BookingModel.countDocuments({
    userId,
    promotionId: promo._id,
    status: { $in: ["pending", "confirmed"] },
  });
  if (used >= promo.perUserLimit) throw new HttpError(400, "Bạn đã dùng hết lượt của mã này");
  return { promo, discount: computeDiscount(promo, total) };
}

/** Trừ một lượt dùng, chỉ thành công nếu mã còn lượt (an toàn khi nhiều người dùng cùng lúc). */
export async function reservePromotionUse(promoId: Types.ObjectId, session: ClientSession) {
  const res = await PromotionModel.updateOne(
    {
      _id: promoId,
      active: true,
      $or: [{ usageLimit: null }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }],
    },
    { $inc: { usedCount: 1 } },
    { session }
  );
  if (!res.modifiedCount) throw new ConflictError("Mã khuyến mãi vừa hết lượt sử dụng");
}

/** Hoàn lại lượt khi lượt đặt bị hủy. */
export async function releasePromotionUse(promoId: Types.ObjectId | string, session: ClientSession) {
  await PromotionModel.updateOne({ _id: promoId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });
}

// ---------- Quản lý ----------

async function toDtos(promos: PromoDoc[]): Promise<PromotionDto[]> {
  const venues = await VenueModel.find({ _id: { $in: promos.map((p) => p.venueId).filter(Boolean) } }, { name: 1 }).lean();
  const venueMap = new Map(venues.map((v) => [String(v._id), v.name]));
  const today = vnNow().date;
  return promos.map((p) => ({
    id: String(p._id),
    code: p.code,
    name: p.name,
    type: p.type,
    value: p.value,
    maxDiscount: p.maxDiscount ?? undefined,
    minOrder: p.minOrder,
    venue: p.venueId ? { id: String(p.venueId), name: venueMap.get(String(p.venueId)) ?? "" } : undefined,
    startsAt: p.startsAt,
    endsAt: p.endsAt,
    usageLimit: p.usageLimit ?? undefined,
    perUserLimit: p.perUserLimit,
    usedCount: p.usedCount,
    active: p.active,
    state: promotionState(p, today),
  }));
}

/** Chủ sân thấy mã của các sân mình; admin thấy tất cả. */
export async function listPromotions(user: AuthUser) {
  let filter: Record<string, unknown> = {};
  if (user.role !== "admin") {
    const venues = await VenueModel.find({ ownerId: user.id }, { _id: 1 }).lean();
    filter = { venueId: { $in: venues.map((v) => v._id) } };
  }
  const promos = (await PromotionModel.find(filter).sort({ createdAt: -1 }).lean()) as PromoDoc[];
  return toDtos(promos);
}

async function assertCanManage(user: AuthUser, venueId?: string | null) {
  if (user.role === "admin") return;
  if (!venueId) throw new HttpError(403, "Chỉ admin mới tạo mã áp dụng cho mọi sân");
  const venue = await VenueModel.findById(venueId, { ownerId: 1 }).lean();
  if (!venue || String(venue.ownerId) !== user.id) throw new HttpError(403, "Bạn không quản lý sân này");
}

export async function createPromotion(user: AuthUser, input: CreatePromotionInput) {
  await assertCanManage(user, input.venueId);
  try {
    const promo = await PromotionModel.create({
      ...input,
      maxDiscount: input.type === "percent" ? input.maxDiscount : undefined,
      venueId: input.venueId ?? null,
      usageLimit: input.usageLimit ?? null,
      createdBy: user.id,
    });
    return (await toDtos([promo.toObject() as PromoDoc]))[0];
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ConflictError("Mã này đã tồn tại, hãy chọn mã khác");
    throw err;
  }
}

export async function updatePromotion(
  user: AuthUser,
  id: string,
  input: { name?: string; endsAt?: string; usageLimit?: number | null; active?: boolean }
) {
  const promo = await PromotionModel.findById(id);
  if (!promo) throw new NotFoundError("Không tìm thấy mã khuyến mãi");
  await assertCanManage(user, promo.venueId ? String(promo.venueId) : null);
  if (input.endsAt && input.endsAt < promo.startsAt) throw new HttpError(400, "Ngày kết thúc phải sau ngày bắt đầu");
  promo.set(input);
  await promo.save();
  return (await toDtos([promo.toObject() as PromoDoc]))[0];
}

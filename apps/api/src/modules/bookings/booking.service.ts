import mongoose, { Types } from "mongoose";
import type { AvailabilitySlot, CreateBookingInput } from "@booking-sport/shared";
import { env } from "../../config/env";
import { emitCourtUpdated } from "../../realtime/socket";
import { ConflictError, HttpError, NotFoundError } from "../../utils/errors";
import { addMinutes, dayOfWeek, fromMinutes, toMinutes, vnNow } from "../../utils/time";
import { CourtModel } from "../venues/court.model";
import { PricingRuleModel } from "../venues/pricingRule.model";
import { BookingModel } from "./booking.model";
import { SlotLockModel } from "./slotLock.model";

type SlotInfo = { price: number; end: string };

/** Bảng giá từng slot của sân trong ngày, sinh từ pricingRules. */
async function slotPrices(courtId: string, date: string): Promise<Map<string, SlotInfo>> {
  const rules = await PricingRuleModel.find({ courtId, daysOfWeek: dayOfWeek(date) }).lean();
  const prices = new Map<string, SlotInfo>();
  for (const rule of rules) {
    const end = toMinutes(rule.endTime);
    for (let t = toMinutes(rule.startTime); t + rule.slotMinutes <= end; t += rule.slotMinutes) {
      prices.set(fromMinutes(t), { price: rule.price, end: fromMinutes(t + rule.slotMinutes) });
    }
  }
  return prices;
}

/** Slot đã bắt đầu (theo giờ VN) thì không đặt được nữa. */
function isPast(date: string, slot: string, now = vnNow()) {
  return date < now.date || (date === now.date && toMinutes(slot) <= now.minutes);
}

/** Lịch trống = slot từ pricingRules trừ đi slotLocks và các slot đã qua giờ. */
export async function getAvailability(courtId: string, date: string): Promise<AvailabilitySlot[]> {
  const court = await CourtModel.findById(courtId, { status: 1 }).lean();
  if (!court || court.status !== "active") return [];
  const [prices, locks] = await Promise.all([
    slotPrices(courtId, date),
    SlotLockModel.find({ courtId, date }, { slot: 1 }).lean(),
  ]);
  const taken = new Set(locks.map((l) => l.slot));
  const now = vnNow();
  return [...prices.entries()]
    .sort(([a], [b]) => toMinutes(a) - toMinutes(b))
    .map(([slot, { price, end }]) => ({
      slot,
      end,
      price,
      available: !taken.has(slot) && !isPast(date, slot, now),
    }));
}

function generateCode() {
  const d = new Date();
  const ymd = `${d.getFullYear() % 100}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `SB${ymd}${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

function isDuplicateKey(err: unknown) {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}

/**
 * Đặt sân: tạo booking pending + khóa từng slot trong MỘT transaction.
 * Nếu bất kỳ slot nào đã bị khóa, unique index ném E11000 và toàn bộ bị rollback.
 */
export async function createBooking(userId: string, input: CreateBookingInput) {
  const court = await CourtModel.findById(input.courtId).lean();
  if (!court || court.status !== "active") throw new NotFoundError("Sân không tồn tại hoặc đang bảo trì");

  const slots = [...new Set(input.slots)];
  const prices = await slotPrices(input.courtId, input.date);
  const missing = slots.filter((s) => !prices.has(s));
  if (missing.length) throw new HttpError(400, `Khung giờ không mở: ${missing.join(", ")}`);
  const past = slots.filter((s) => isPast(input.date, s));
  if (past.length) throw new HttpError(400, `Khung giờ đã qua: ${past.join(", ")}`);
  // TODO: áp dụng promotionCode.

  const totalPrice = slots.reduce((sum, s) => sum + prices.get(s)!.price, 0);
  const expiresAt = addMinutes(new Date(), env.BOOKING_HOLD_MINUTES);

  const session = await mongoose.startSession();
  try {
    let bookingId!: Types.ObjectId;
    await session.withTransaction(async () => {
      const [booking] = await BookingModel.create(
        [
          {
            code: generateCode(),
            userId,
            venueId: court.venueId,
            courtId: court._id,
            date: input.date,
            slots,
            totalPrice,
            finalPrice: totalPrice,
            status: "pending",
            expiresAt,
          },
        ],
        { session }
      );
      bookingId = booking._id;
      await SlotLockModel.insertMany(
        slots.map((slot) => ({ courtId: court._id, date: input.date, slot, bookingId, expiresAt })),
        { session, ordered: true }
      );
    });
    emitCourtUpdated(input.courtId, input.date);
    return BookingModel.findById(bookingId).lean();
  } catch (err) {
    if (isDuplicateKey(err)) throw new ConflictError("Khung giờ vừa có người đặt, vui lòng chọn giờ khác");
    throw err;
  } finally {
    await session.endSession();
  }
}

/** Gọi từ webhook thanh toán thành công: chốt booking và giữ lock vĩnh viễn. */
export async function confirmBooking(bookingId: string) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const booking = await BookingModel.findOneAndUpdate(
        { _id: bookingId, status: "pending", expiresAt: { $gt: new Date() } },
        { $set: { status: "confirmed" }, $unset: { expiresAt: 1 } },
        { session, new: true }
      );
      if (!booking) throw new ConflictError("Booking đã hết hạn giữ chỗ, cần hoàn tiền");
      const res = await SlotLockModel.updateMany({ bookingId }, { $unset: { expiresAt: 1 } }, { session });
      if (res.matchedCount !== booking.slots.length) {
        throw new ConflictError("Mất khóa slot, cần hoàn tiền");
      }
    });
  } finally {
    await session.endSession();
  }
}

export async function cancelBooking(bookingId: string, userId: string, reason?: string) {
  const session = await mongoose.startSession();
  try {
    let courtId = "";
    let date = "";
    await session.withTransaction(async () => {
      const booking = await BookingModel.findOneAndUpdate(
        { _id: bookingId, userId, status: { $in: ["pending", "confirmed"] } },
        { $set: { status: "cancelled", cancelledAt: new Date(), cancelReason: reason } },
        { session, new: true }
      );
      if (!booking) throw new NotFoundError("Không tìm thấy booking có thể hủy");
      // TODO: kiểm tra chính sách hủy (vd. trước giờ chơi X tiếng) và hoàn tiền.
      await SlotLockModel.deleteMany({ bookingId }, { session });
      courtId = booking.courtId.toString();
      date = booking.date;
    });
    emitCourtUpdated(courtId, date);
    return BookingModel.findById(bookingId).lean();
  } finally {
    await session.endSession();
  }
}

/**
 * Chạy định kỳ: booking pending quá hạn -> cancelled, xóa lock.
 * TTL index cũng tự xóa lock nhưng có thể trễ ~60 giây.
 */
export async function expirePendingBookings() {
  const expired = await BookingModel.find(
    { status: "pending", expiresAt: { $lte: new Date() } },
    { _id: 1, courtId: 1, date: 1 }
  ).lean();
  for (const b of expired) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await BookingModel.updateOne(
          { _id: b._id, status: "pending" },
          { $set: { status: "cancelled", cancelledAt: new Date(), cancelReason: "expired" } },
          { session }
        );
        if (updated.modifiedCount) await SlotLockModel.deleteMany({ bookingId: b._id }, { session });
      });
      emitCourtUpdated(b.courtId.toString(), b.date);
    } finally {
      await session.endSession();
    }
  }
  return expired.length;
}

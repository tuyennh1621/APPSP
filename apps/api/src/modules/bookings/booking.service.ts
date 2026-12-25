import mongoose, { Types } from "mongoose";
import {
  areContiguous,
  type AvailabilitySlot,
  type BookingDto,
  type BookingStatus,
  type CreateBookingInput,
  type PaymentMethod,
} from "@booking-sport/shared";
import { env } from "../../config/env";
import type { AuthUser } from "../../middleware/auth";
import { emitCourtUpdated } from "../../realtime/socket";
import { ConflictError, HttpError, NotFoundError } from "../../utils/errors";
import { dayOfWeek, fromMinutes, toMinutes, vnNow } from "../../utils/time";
import { notify } from "../notifications/notification.service";
import { evaluatePromotion, releasePromotionUse, reservePromotionUse } from "../promotions/promotion.service";
import { ratingsByBooking } from "../reviews/review.service";
import { UserModel } from "../users/user.model";
import { CourtModel } from "../venues/court.model";
import { PricingRuleModel } from "../venues/pricingRule.model";
import { SportModel } from "../venues/sport.model";
import { VenueModel } from "../venues/venue.model";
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

/** Thời điểm (date, HH:mm) đã tới hoặc đã qua theo giờ VN. */
function isPast(date: string, time: string, now = vnNow()) {
  return date < now.date || (date === now.date && toMinutes(time) <= now.minutes);
}

/** Số phút từ bây giờ (giờ VN) tới thời điểm (date, HH:mm); âm nếu đã qua. */
function minutesUntil(date: string, time: string, now = vnNow()) {
  const days = (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${now.date}T00:00:00Z`)) / 86_400_000;
  return days * 1440 + toMinutes(time) - now.minutes;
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
  const { date } = vnNow();
  return `SB${date.slice(2).replace(/-/g, "")}${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

function isDuplicateKey(err: unknown) {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}

// ---------- DTO ----------

type BookingDoc = {
  _id: Types.ObjectId;
  code: string;
  userId: Types.ObjectId;
  venueId: Types.ObjectId;
  courtId: Types.ObjectId;
  date: string;
  slots: string[];
  startTime: string;
  endTime: string;
  totalPrice: number;
  discount: number;
  finalPrice: number;
  paymentMethod: string;
  promotionId?: Types.ObjectId | null;
  promotionCode?: string | null;
  note?: string | null;
  status: string;
  cancelReason?: string | null;
  cancelledBy?: string | null;
  createdAt: Date;
};

const isManager = (user: AuthUser, venueOwnerId: string) => user.role === "admin" || venueOwnerId === user.id;

/** Khách hủy: chờ xác nhận thì hủy được tới giờ chơi; đã xác nhận phải trước giờ chơi N phút. */
function customerCanCancel(b: BookingDoc) {
  if (b.status === "pending") return minutesUntil(b.date, b.startTime) > 0;
  if (b.status === "confirmed") return minutesUntil(b.date, b.startTime) >= env.CANCEL_BEFORE_MINUTES;
  return false;
}

/** Chủ sân/admin hủy (từ chối) được tới khi hết giờ chơi. */
function managerCanCancel(b: BookingDoc) {
  return (b.status === "pending" || b.status === "confirmed") && minutesUntil(b.date, b.endTime) > 0;
}

async function toDtos(bookings: BookingDoc[], viewer: AuthUser): Promise<BookingDto[]> {
  if (!bookings.length) return [];
  const [venues, courts] = await Promise.all([
    VenueModel.find({ _id: { $in: bookings.map((b) => b.venueId) } }).lean(),
    CourtModel.find({ _id: { $in: bookings.map((b) => b.courtId) } }).lean(),
  ]);
  const sports = await SportModel.find({ _id: { $in: courts.map((c) => c.sportId) } }).lean();
  const venueMap = new Map(venues.map((v) => [String(v._id), v]));
  const courtMap = new Map(courts.map((c) => [String(c._id), c]));
  const sportMap = new Map(sports.map((s) => [String(s._id), s.name]));

  const managedVenueIds = new Set(
    venues.filter((v) => isManager(viewer, String(v.ownerId))).map((v) => String(v._id))
  );
  const customers = managedVenueIds.size
    ? await UserModel.find({ _id: { $in: bookings.map((b) => b.userId) } }, { name: 1, phone: 1 }).lean()
    : [];
  const customerMap = new Map(customers.map((u) => [String(u._id), u]));
  const ratings = await ratingsByBooking(bookings.map((b) => b._id));

  return bookings.map((b) => {
    const venue = venueMap.get(String(b.venueId));
    const court = courtMap.get(String(b.courtId));
    const manages = managedVenueIds.has(String(b.venueId));
    const isOwnBooking = String(b.userId) === viewer.id;
    const customer = manages ? customerMap.get(String(b.userId)) : undefined;
    const started = isPast(b.date, b.startTime);
    // Booking đã xác nhận mà hết giờ chơi thì hiển thị là "Đã chơi"
    const status = (b.status === "confirmed" && isPast(b.date, b.endTime) ? "completed" : b.status) as BookingStatus;
    return {
      id: String(b._id),
      code: b.code,
      status,
      paymentMethod: b.paymentMethod as PaymentMethod,
      date: b.date,
      startTime: b.startTime,
      endTime: b.endTime,
      slots: b.slots,
      totalPrice: b.totalPrice,
      discount: b.discount,
      finalPrice: b.finalPrice,
      promotionCode: b.promotionCode ?? undefined,
      note: b.note ?? undefined,
      venue: {
        id: String(b.venueId),
        name: venue?.name ?? "Sân đã xóa",
        address: venue?.address ?? "",
        phone: venue?.phone ?? undefined,
      },
      court: {
        id: String(b.courtId),
        name: court?.name ?? "",
        sportName: court ? sportMap.get(String(court.sportId)) : undefined,
      },
      customer: customer ? { id: String(customer._id), name: customer.name, phone: customer.phone } : undefined,
      cancelReason: b.cancelReason ?? undefined,
      cancelledBy: (b.cancelledBy ?? undefined) as BookingDto["cancelledBy"],
      createdAt: new Date(b.createdAt).toISOString(),
      started,
      canCancel: (manages && managerCanCancel(b)) || (isOwnBooking && customerCanCancel(b)),
      canConfirm: manages && b.status === "pending" && b.paymentMethod === "pay_at_venue" && !isPast(b.date, b.endTime),
      canReview: isOwnBooking && b.status === "confirmed" && isPast(b.date, b.endTime) && !ratings.has(String(b._id)),
      reviewRating: ratings.get(String(b._id)),
    };
  });
}

// ---------- Đặt sân ----------

/**
 * Đặt sân: tạo booking + khóa từng slot trong MỘT transaction.
 * Nếu bất kỳ slot nào đã bị khóa, unique index ném E11000 và toàn bộ bị rollback.
 *
 * - Trả tại sân: booking "Chờ xác nhận", giữ chỗ tới khi chủ sân xác nhận hoặc từ chối.
 * - Online: giữ chỗ BOOKING_HOLD_MINUTES phút chờ thanh toán (chưa mở).
 */
/**
 * Kiểm tra một lựa chọn slot và tính tổng tiền (dùng cho đặt sân và xem trước mã khuyến mãi).
 */
export async function quoteBooking(courtId: string, date: string, inputSlots: string[]) {
  const court = await CourtModel.findById(courtId).lean();
  if (!court || court.status !== "active") throw new NotFoundError("Sân không tồn tại hoặc đang bảo trì");
  const venue = await VenueModel.findById(court.venueId, { status: 1 }).lean();
  if (!venue || venue.status !== "active") throw new NotFoundError("Sân chưa mở đặt");

  const slots = [...new Set(inputSlots)].sort((a, b) => toMinutes(a) - toMinutes(b));
  const prices = await slotPrices(courtId, date);
  const missing = slots.filter((s) => !prices.has(s));
  if (missing.length) throw new HttpError(400, `Khung giờ không mở: ${missing.join(", ")}`);
  const past = slots.filter((s) => isPast(date, s));
  if (past.length) throw new HttpError(400, `Khung giờ đã qua: ${past.join(", ")}`);
  if (!areContiguous(slots.map((s) => ({ start: s, end: prices.get(s)!.end })))) {
    throw new HttpError(400, "Các khung giờ phải liền nhau");
  }
  const maxDays = env.BOOKING_MAX_DAYS_AHEAD;
  if (minutesUntil(date, "00:00") > maxDays * 1440) {
    throw new HttpError(400, `Chỉ đặt trước tối đa ${maxDays} ngày`);
  }
  return {
    court,
    venueId: court.venueId,
    slots,
    endTime: prices.get(slots[slots.length - 1])!.end,
    totalPrice: slots.reduce((sum, s) => sum + prices.get(s)!.price, 0),
  };
}

export async function createBooking(user: AuthUser, input: CreateBookingInput) {
  if (input.paymentMethod === "online") {
    throw new HttpError(400, "Thanh toán online chưa hỗ trợ, vui lòng chọn trả tại sân");
  }
  const { court, slots, endTime, totalPrice } = await quoteBooking(input.courtId, input.date, input.slots);

  // Chống giữ chỗ ảo: giới hạn số booking trả tại sân đang chờ xác nhận
  const now = vnNow();
  const pendingCount = await BookingModel.countDocuments({
    userId: user.id,
    status: "pending",
    paymentMethod: "pay_at_venue",
    date: { $gte: now.date },
  });
  if (pendingCount >= env.MAX_PENDING_BOOKINGS) {
    throw new HttpError(
      429,
      `Bạn đang có ${pendingCount} lượt đặt chờ xác nhận. Vui lòng chờ chủ sân xác nhận hoặc hủy bớt.`
    );
  }

  const promotion = input.promotionCode
    ? await evaluatePromotion(input.promotionCode, user.id, court.venueId, totalPrice)
    : null;
  const discount = promotion?.discount ?? 0;
  // Trả tại sân: không có hạn giữ chỗ. Khi mở thanh toán online: addMinutes(new Date(), env.BOOKING_HOLD_MINUTES)
  const expiresAt: Date | undefined = undefined;

  const session = await mongoose.startSession();
  try {
    let bookingId!: Types.ObjectId;
    await session.withTransaction(async () => {
      if (promotion) await reservePromotionUse(promotion.promo._id, session);
      const [booking] = await BookingModel.create(
        [
          {
            code: generateCode(),
            userId: user.id,
            venueId: court.venueId,
            courtId: court._id,
            date: input.date,
            slots,
            startTime: slots[0],
            endTime,
            totalPrice,
            discount,
            finalPrice: totalPrice - discount,
            promotionId: promotion?.promo._id,
            promotionCode: promotion?.promo.code,
            paymentMethod: input.paymentMethod,
            note: input.note,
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
    const dto = await getBooking(String(bookingId), user);
    const owner = await VenueModel.findById(court.venueId, { ownerId: 1 }).lean();
    if (owner && String(owner.ownerId) !== user.id) {
      void notify([owner.ownerId], {
        type: "booking_created",
        title: "Có lượt đặt sân mới",
        body: `${dto.court.name} · ${dto.startTime}–${dto.endTime} ngày ${dto.date.split("-").reverse().join("/")} · chờ bạn xác nhận`,
        data: { bookingId: dto.id, venueId: dto.venue.id },
      });
    }
    return dto;
  } catch (err) {
    if (isDuplicateKey(err)) throw new ConflictError("Khung giờ vừa có người đặt, vui lòng chọn giờ khác");
    throw err;
  } finally {
    await session.endSession();
  }
}

/** Người đặt, chủ sân của sân đó hoặc admin mới xem được booking. */
export async function getBooking(id: string, viewer: AuthUser): Promise<BookingDto> {
  const booking = (await BookingModel.findById(id).lean()) as BookingDoc | null;
  if (!booking) throw new NotFoundError("Không tìm thấy lượt đặt");
  if (String(booking.userId) !== viewer.id && viewer.role !== "admin") {
    const venue = await VenueModel.findById(booking.venueId, { ownerId: 1 }).lean();
    if (!venue || String(venue.ownerId) !== viewer.id) throw new NotFoundError("Không tìm thấy lượt đặt");
  }
  const [dto] = await toDtos([booking], viewer);
  return dto;
}

export async function listMyBookings(viewer: AuthUser, scope: "upcoming" | "past" | "all", page: number, limit: number) {
  const now = vnNow();
  const filter: Record<string, unknown> = { userId: viewer.id };
  if (scope === "upcoming") filter.date = { $gte: now.date };
  if (scope === "past") filter.date = { $lte: now.date };
  const sort: Record<string, 1 | -1> = scope === "upcoming" ? { date: 1, startTime: 1 } : { date: -1, startTime: -1 };

  // Lọc thêm theo giờ trong ngày hôm nay sau khi lấy (hôm nay có thể vừa sắp tới vừa đã qua)
  const all = (await BookingModel.find(filter).sort(sort).lean()) as BookingDoc[];
  const items = all.filter((b) => {
    if (scope === "upcoming") return !isPast(b.date, b.endTime, now);
    if (scope === "past") return isPast(b.date, b.endTime, now);
    return true;
  });
  const pageItems = items.slice((page - 1) * limit, page * limit);
  return { items: await toDtos(pageItems, viewer), total: items.length, page, limit };
}

/** Lịch đặt các sân mình quản lý (admin: tất cả). */
export async function listOwnerBookings(
  viewer: AuthUser,
  q: { venueId?: string; date?: string; status?: BookingStatus; page: number; limit: number }
) {
  const venueFilter: Record<string, unknown> = viewer.role === "admin" ? {} : { ownerId: viewer.id };
  if (q.venueId) venueFilter._id = q.venueId;
  const venues = await VenueModel.find(venueFilter, { _id: 1 }).lean();
  const filter: Record<string, unknown> = { venueId: { $in: venues.map((v) => v._id) } };
  if (q.date) filter.date = q.date;
  if (q.status) filter.status = q.status === "completed" ? "confirmed" : q.status;

  const [items, total] = await Promise.all([
    BookingModel.find(filter)
      .sort(q.date ? { startTime: 1 } : { date: -1, startTime: 1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    BookingModel.countDocuments(filter),
  ]);
  return { items: await toDtos(items as BookingDoc[], viewer), total, page: q.page, limit: q.limit };
}

async function loadForManage(id: string, viewer: AuthUser) {
  const booking = (await BookingModel.findById(id).lean()) as BookingDoc | null;
  if (!booking) throw new NotFoundError("Không tìm thấy lượt đặt");
  const venue = await VenueModel.findById(booking.venueId, { ownerId: 1 }).lean();
  const manages = !!venue && isManager(viewer, String(venue.ownerId));
  const isOwn = String(booking.userId) === viewer.id;
  if (!manages && !isOwn) throw new NotFoundError("Không tìm thấy lượt đặt");
  return { booking, manages, isOwn };
}

/** Chủ sân xác nhận booking trả tại sân. */
export async function confirmBooking(id: string, viewer: AuthUser) {
  const { booking, manages } = await loadForManage(id, viewer);
  if (!manages) throw new HttpError(403, "Chỉ chủ sân mới xác nhận được");
  if (booking.paymentMethod !== "pay_at_venue") throw new HttpError(400, "Booking online được xác nhận khi thanh toán");
  if (isPast(booking.date, booking.endTime)) throw new HttpError(400, "Đã quá giờ chơi");
  const res = await BookingModel.updateOne(
    { _id: id, status: "pending" },
    { $set: { status: "confirmed", confirmedAt: new Date() } }
  );
  if (!res.modifiedCount) throw new ConflictError("Lượt đặt không còn ở trạng thái chờ xác nhận");
  const dto = await getBooking(id, viewer);
  void notify([booking.userId], {
    type: "booking_confirmed",
    title: "Lượt đặt đã được xác nhận",
    body: `${dto.venue.name} · ${dto.court.name} · ${dto.startTime}–${dto.endTime} ngày ${dto.date.split("-").reverse().join("/")}`,
    data: { bookingId: dto.id, venueId: dto.venue.id },
  });
  return dto;
}

/** Khách hủy, hoặc chủ sân/admin hủy (từ chối). Nhả slot ngay để người khác đặt. */
export async function cancelBooking(id: string, viewer: AuthUser, reason?: string) {
  const { booking, manages, isOwn } = await loadForManage(id, viewer);
  const byManager = manages && managerCanCancel(booking);
  if (!byManager) {
    if (!isOwn) throw new HttpError(403, "Bạn không thể hủy lượt đặt này");
    if (!customerCanCancel(booking)) {
      throw new HttpError(
        400,
        booking.status === "confirmed"
          ? `Chỉ được hủy trước giờ chơi ít nhất ${Math.round(env.CANCEL_BEFORE_MINUTES / 60)} giờ. Vui lòng liên hệ chủ sân.`
          : "Lượt đặt này không thể hủy"
      );
    }
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const res = await BookingModel.updateOne(
        { _id: id, status: { $in: ["pending", "confirmed"] } },
        {
          $set: {
            status: "cancelled",
            cancelledAt: new Date(),
            cancelledBy: byManager && !isOwn ? "owner" : "customer",
            cancelReason: reason,
          },
          $unset: { expiresAt: 1 },
        },
        { session }
      );
      if (!res.modifiedCount) throw new ConflictError("Lượt đặt đã được hủy trước đó");
      await SlotLockModel.deleteMany({ bookingId: id }, { session });
      if (booking.promotionId) await releasePromotionUse(booking.promotionId, session);
    });
  } finally {
    await session.endSession();
  }
  emitCourtUpdated(String(booking.courtId), booking.date);
  const dto = await getBooking(id, viewer);
  const when = `${dto.startTime}–${dto.endTime} ngày ${dto.date.split("-").reverse().join("/")}`;
  if (byManager && !isOwn) {
    void notify([booking.userId], {
      type: "booking_cancelled",
      title: "Chủ sân đã hủy lượt đặt",
      body: `${dto.venue.name} · ${when}${reason ? ` · Lý do: ${reason}` : ""}`,
      data: { bookingId: dto.id, venueId: dto.venue.id },
    });
  } else {
    const venue = await VenueModel.findById(booking.venueId, { ownerId: 1 }).lean();
    if (venue && String(venue.ownerId) !== viewer.id) {
      void notify([venue.ownerId], {
        type: "booking_cancelled",
        title: "Khách đã hủy lượt đặt",
        body: `${dto.court.name} · ${when}${reason ? ` · Lý do: ${reason}` : ""}`,
        data: { bookingId: dto.id, venueId: dto.venue.id },
      });
    }
  }
  return dto;
}

/** Gọi từ webhook thanh toán online thành công: chốt booking và giữ lock vĩnh viễn. */
export async function confirmOnlinePayment(bookingId: string) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const booking = await BookingModel.findOneAndUpdate(
        { _id: bookingId, status: "pending", expiresAt: { $gt: new Date() } },
        { $set: { status: "confirmed", confirmedAt: new Date() }, $unset: { expiresAt: 1 } },
        { session, returnDocument: "after" }
      );
      if (!booking) throw new ConflictError("Booking đã hết hạn giữ chỗ, cần hoàn tiền");
      const res = await SlotLockModel.updateMany({ bookingId }, { $unset: { expiresAt: 1 } }, { session });
      if (res.matchedCount !== booking.slots.length) throw new ConflictError("Mất khóa slot, cần hoàn tiền");
    });
  } finally {
    await session.endSession();
  }
}

/**
 * Chạy định kỳ: booking online quá hạn giữ chỗ -> cancelled, xóa lock.
 * (Trả tại sân không có expiresAt nên không bị hủy tự động.)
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
          { $set: { status: "cancelled", cancelledAt: new Date(), cancelledBy: "system", cancelReason: "Hết hạn thanh toán" } },
          { session }
        );
        if (updated.modifiedCount) await SlotLockModel.deleteMany({ bookingId: b._id }, { session });
      });
      emitCourtUpdated(String(b.courtId), b.date);
    } finally {
      await session.endSession();
    }
  }
  return expired.length;
}

import { Types } from "mongoose";
import type { ReportQuery, RevenueReport } from "@booking-sport/shared";
import type { AuthUser } from "../../middleware/auth";
import { HttpError } from "../../utils/errors";
import { dayOfWeek, toMinutes, vnNow } from "../../utils/time";
import { BookingModel } from "../bookings/booking.model";
import { CourtModel } from "../venues/court.model";
import { PricingRuleModel } from "../venues/pricingRule.model";
import { VenueModel } from "../venues/venue.model";

/** Danh sách ngày YYYY-MM-DD từ from tới to (tính cả hai đầu). */
export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

/** Số khung mở bán của mỗi sân con mỗi ngày trong tuần, tính từ bảng giá. */
export function slotsPerWeekday(rules: { daysOfWeek: number[]; startTime: string; endTime: string; slotMinutes: number }[]) {
  const perDay = [0, 0, 0, 0, 0, 0, 0];
  for (const r of rules) {
    const n = Math.floor((toMinutes(r.endTime) - toMinutes(r.startTime)) / r.slotMinutes);
    for (const d of r.daysOfWeek) perDay[d] += n;
  }
  return perDay;
}

export async function revenueReport(user: AuthUser, q: ReportQuery): Promise<RevenueReport> {
  const venueFilter: Record<string, unknown> = user.role === "admin" ? {} : { ownerId: user.id };
  if (q.venueId) venueFilter._id = new Types.ObjectId(q.venueId);
  const venues = await VenueModel.find(venueFilter, { name: 1 }).lean();
  if (q.venueId && !venues.length) throw new HttpError(403, "Bạn không quản lý sân này");
  const venueIds = venues.map((v) => v._id);

  const [bookings, courts] = await Promise.all([
    BookingModel.find(
      { venueId: { $in: venueIds }, date: { $gte: q.from, $lte: q.to } },
      { venueId: 1, courtId: 1, date: 1, startTime: 1, slots: 1, status: 1, finalPrice: 1, discount: 1 }
    ).lean(),
    CourtModel.find({ venueId: { $in: venueIds } }, { name: 1, venueId: 1, status: 1 }).lean(),
  ]);
  const rules = await PricingRuleModel.find({ courtId: { $in: courts.map((c) => c._id) } }).lean();

  // Số khung mở bán trong kỳ (chỉ tính tới hôm nay, ngày tương lai chưa "bán" được hết)
  const today = vnNow().date;
  const days = dateRange(q.from, q.to < today ? q.to : today);
  const capacityByCourt = new Map<string, number>();
  for (const c of courts.filter((c) => c.status === "active")) {
    const perDay = slotsPerWeekday(rules.filter((r) => String(r.courtId) === String(c._id)));
    capacityByCourt.set(String(c._id), days.reduce((sum, d) => sum + perDay[dayOfWeek(d)], 0));
  }

  const venueName = new Map(venues.map((v) => [String(v._id), v.name]));
  const courtInfo = new Map(courts.map((c) => [String(c._id), c]));
  const byDay = new Map(dateRange(q.from, q.to).map((d) => [d, { date: d, revenue: 0, bookings: 0 }]));
  const byVenue = new Map(venues.map((v) => [String(v._id), { venueId: String(v._id), name: v.name, revenue: 0, bookings: 0, sold: 0 }]));
  const byCourt = new Map<string, { courtId: string; name: string; venueName: string; revenue: number; bookings: number }>();
  const byHour = Array.from({ length: 24 }, () => 0);
  const totals = { revenue: 0, pendingRevenue: 0, discount: 0, bookings: 0, confirmed: 0, pending: 0, cancelled: 0, soldSlots: 0, pastSold: 0 };

  for (const b of bookings) {
    totals.bookings++;
    if (b.status === "cancelled") {
      totals.cancelled++;
      continue;
    }
    if (b.status === "pending") {
      totals.pending++;
      totals.pendingRevenue += b.finalPrice;
      continue;
    }
    // confirmed (gồm cả đã chơi)
    totals.confirmed++;
    totals.revenue += b.finalPrice;
    totals.discount += b.discount ?? 0;
    totals.soldSlots += b.slots.length;
    if (b.date <= today) totals.pastSold += b.slots.length;
    const day = byDay.get(b.date);
    if (day) {
      day.revenue += b.finalPrice;
      day.bookings++;
    }
    const v = byVenue.get(String(b.venueId));
    if (v) {
      v.revenue += b.finalPrice;
      v.bookings++;
      if (b.date <= today) v.sold += b.slots.length;
    }
    const c = courtInfo.get(String(b.courtId));
    const ck = String(b.courtId);
    const cur = byCourt.get(ck) ?? {
      courtId: ck,
      name: c?.name ?? "",
      venueName: venueName.get(String(b.venueId)) ?? "",
      revenue: 0,
      bookings: 0,
    };
    cur.revenue += b.finalPrice;
    cur.bookings++;
    byCourt.set(ck, cur);
    byHour[Math.floor(toMinutes(b.startTime) / 60)]++;
  }

  const capacity = [...capacityByCourt.values()].reduce((s, n) => s + n, 0);
  const venueCapacity = (venueId: string) =>
    courts
      .filter((c) => String(c.venueId) === venueId)
      .reduce((s, c) => s + (capacityByCourt.get(String(c._id)) ?? 0), 0);

  // Giờ đã bán: số khung × độ dài khung theo bảng giá của sân con đó
  const minutesSold = bookings
    .filter((b) => b.status === "confirmed")
    .reduce((s, b) => {
      const ruleMinutes = rules.find((r) => String(r.courtId) === String(b.courtId))?.slotMinutes ?? 60;
      return s + b.slots.length * ruleMinutes;
    }, 0);

  return {
    from: q.from,
    to: q.to,
    totals: {
      revenue: totals.revenue,
      pendingRevenue: totals.pendingRevenue,
      discount: totals.discount,
      bookings: totals.bookings,
      confirmed: totals.confirmed,
      pending: totals.pending,
      cancelled: totals.cancelled,
      cancelRate: totals.bookings ? Math.round((totals.cancelled / totals.bookings) * 1000) / 1000 : 0,
      hoursBooked: Math.round((minutesSold / 60) * 10) / 10,
      occupancy: capacity ? Math.round((totals.pastSold / capacity) * 1000) / 1000 : 0,
    },
    byDay: [...byDay.values()],
    byVenue: [...byVenue.values()]
      .map(({ sold, ...v }) => {
        const cap = venueCapacity(v.venueId);
        return { ...v, occupancy: cap ? Math.round((sold / cap) * 1000) / 1000 : 0 };
      })
      .sort((a, b) => b.revenue - a.revenue),
    byCourt: [...byCourt.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    byHour,
  };
}

import { Types } from "mongoose";
import { shortName, type ReviewDto, type ReviewInput, type ReviewSummary } from "@booking-sport/shared";
import type { AuthUser } from "../../middleware/auth";
import { ConflictError, HttpError, NotFoundError } from "../../utils/errors";
import { toMinutes, vnNow } from "../../utils/time";
import { BookingModel } from "../bookings/booking.model";
import { notify } from "../notifications/notification.service";
import { UserModel } from "../users/user.model";
import { CourtModel } from "../venues/court.model";
import { VenueModel } from "../venues/venue.model";
import { ReviewModel } from "./review.model";

/** Chỉ đánh giá được khi đã chơi xong (hết giờ) một lượt đã xác nhận. */
export function bookingEnded(date: string, endTime: string, now = vnNow()) {
  return date < now.date || (date === now.date && toMinutes(endTime) <= now.minutes);
}

/** Tính lại điểm trung bình của sân sau khi có đánh giá mới. */
async function recomputeVenueRating(venueId: Types.ObjectId | string) {
  const [agg] = await ReviewModel.aggregate<{ avg: number; count: number }>([
    { $match: { venueId: new Types.ObjectId(String(venueId)) } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  await VenueModel.updateOne(
    { _id: venueId },
    { $set: { ratingAvg: agg ? Math.round(agg.avg * 10) / 10 : 0, ratingCount: agg?.count ?? 0 } }
  );
}

export async function createReview(bookingId: string, user: AuthUser, input: ReviewInput) {
  const booking = await BookingModel.findById(bookingId).lean();
  if (!booking || String(booking.userId) !== user.id) throw new NotFoundError("Không tìm thấy lượt đặt");
  if (booking.status !== "confirmed" || !bookingEnded(booking.date, booking.endTime)) {
    throw new HttpError(400, "Chỉ đánh giá được sau khi đã chơi xong lượt đặt đã xác nhận");
  }
  try {
    const review = await ReviewModel.create({
      bookingId: booking._id,
      userId: user.id,
      venueId: booking.venueId,
      courtId: booking.courtId,
      rating: input.rating,
      comment: input.comment || undefined,
    });
    await recomputeVenueRating(booking.venueId);
    const venue = await VenueModel.findById(booking.venueId, { ownerId: 1, name: 1 }).lean();
    if (venue) {
      void notify([venue.ownerId], {
        type: "review_created",
        title: `Đánh giá mới ${"★".repeat(input.rating)}`,
        body: `${venue.name}${input.comment ? `: ${input.comment.slice(0, 80)}` : ""}`,
        data: { venueId: String(venue._id) },
      });
    }
    return (await toDtos([review.toObject()], user))[0];
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ConflictError("Bạn đã đánh giá lượt đặt này");
    throw err;
  }
}

type ReviewDoc = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  venueId: Types.ObjectId;
  courtId?: Types.ObjectId | null;
  rating: number;
  comment?: string | null;
  reply?: { text?: string | null; createdAt?: Date | null } | null;
  createdAt: Date;
};

async function toDtos(reviews: ReviewDoc[], viewer?: AuthUser): Promise<ReviewDto[]> {
  if (!reviews.length) return [];
  const [users, courts, venues] = await Promise.all([
    UserModel.find({ _id: { $in: reviews.map((r) => r.userId) } }, { name: 1, status: 1 }).lean(),
    CourtModel.find({ _id: { $in: reviews.map((r) => r.courtId).filter(Boolean) } }, { name: 1 }).lean(),
    VenueModel.find({ _id: { $in: reviews.map((r) => r.venueId) } }, { ownerId: 1 }).lean(),
  ]);
  const userMap = new Map(users.map((u) => [String(u._id), u.status === "deleted" ? null : u.name]));
  const courtMap = new Map(courts.map((c) => [String(c._id), c.name]));
  const ownerMap = new Map(venues.map((v) => [String(v._id), String(v.ownerId)]));
  return reviews.map((r) => {
    const manages = !!viewer && (viewer.role === "admin" || ownerMap.get(String(r.venueId)) === viewer.id);
    return {
      id: String(r._id),
      venueId: String(r.venueId),
      rating: r.rating,
      comment: r.comment ?? undefined,
      authorName: userMap.get(String(r.userId)) === null ? "Người dùng đã xóa" : shortName(userMap.get(String(r.userId)) ?? "Khách"),
      courtName: r.courtId ? courtMap.get(String(r.courtId)) : undefined,
      createdAt: new Date(r.createdAt).toISOString(),
      reply: r.reply?.text
        ? { text: r.reply.text, createdAt: new Date(r.reply.createdAt ?? r.createdAt).toISOString() }
        : undefined,
      canReply: manages && !r.reply?.text,
    };
  });
}

export async function listVenueReviews(venueId: string, page: number, limit: number, viewer?: AuthUser) {
  const [items, total, dist] = await Promise.all([
    ReviewModel.find({ venueId })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ReviewModel.countDocuments({ venueId }),
    ReviewModel.aggregate<{ _id: number; n: number }>([
      { $match: { venueId: new Types.ObjectId(venueId) } },
      { $group: { _id: "$rating", n: { $sum: 1 } } },
    ]),
  ]);
  const distribution: ReviewSummary["distribution"] = [0, 0, 0, 0, 0];
  for (const d of dist) distribution[d._id - 1] = d.n;
  const sum = distribution.reduce((s, n, i) => s + n * (i + 1), 0);
  const summary: ReviewSummary = {
    ratingAvg: total ? Math.round((sum / total) * 10) / 10 : 0,
    ratingCount: total,
    distribution,
  };
  return { summary, items: await toDtos(items as ReviewDoc[], viewer), total, page, limit };
}

/** Chủ sân phản hồi đánh giá (một lần). */
export async function replyReview(id: string, user: AuthUser, text: string) {
  const review = await ReviewModel.findById(id).lean();
  if (!review) throw new NotFoundError("Không tìm thấy đánh giá");
  const venue = await VenueModel.findById(review.venueId, { ownerId: 1 }).lean();
  if (user.role !== "admin" && String(venue?.ownerId) !== user.id) throw new HttpError(403, "Chỉ chủ sân mới phản hồi được");
  const res = await ReviewModel.updateOne(
    { _id: id, "reply.text": { $exists: false } },
    { $set: { reply: { text, userId: user.id, createdAt: new Date() } } }
  );
  if (!res.modifiedCount) throw new ConflictError("Đánh giá này đã được phản hồi");
  const updated = await ReviewModel.findById(id).lean();
  return (await toDtos([updated as ReviewDoc], user))[0];
}

/** Số sao đã đánh giá cho từng booking (để hiện trên lịch đặt). */
export async function ratingsByBooking(bookingIds: Types.ObjectId[]) {
  const reviews = await ReviewModel.find({ bookingId: { $in: bookingIds } }, { bookingId: 1, rating: 1 }).lean();
  return new Map(reviews.map((r) => [String(r.bookingId), r.rating]));
}

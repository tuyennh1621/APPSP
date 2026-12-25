import { randomBytes } from "crypto";
import type { AuthUser } from "../../middleware/auth";
import { HttpError } from "../../utils/errors";
import { hashPassword, verifyPassword } from "../../utils/password";
import { toMinutes, vnNow } from "../../utils/time";
import { BookingModel } from "../bookings/booking.model";
import { cancelBooking } from "../bookings/booking.service";
import { NotificationModel } from "../notifications/notification.model";
import { VenueModel } from "../venues/venue.model";
import { UserModel } from "./user.model";

export const DELETED_USER_NAME = "Người dùng đã xóa";

/** Lượt đặt chưa hết giờ chơi và chưa hủy. */
async function upcomingBookings(filter: Record<string, unknown>) {
  const now = vnNow();
  const list = await BookingModel.find(
    { ...filter, status: { $in: ["pending", "confirmed"] }, date: { $gte: now.date } },
    { _id: 1, date: 1, endTime: 1 }
  ).lean();
  return list.filter((b) => b.date > now.date || toMinutes(b.endTime) > now.minutes);
}

/**
 * Xóa tài khoản theo yêu cầu (bắt buộc với app trên Google Play):
 * - Hủy các lượt đặt sắp tới của khách (nhả giờ, hoàn lượt mã giảm giá, báo chủ sân).
 * - Chủ sân: ẩn các sân và hủy lượt đặt sắp tới ở sân đó (báo cho khách).
 * - Xóa thông tin cá nhân (tên, SĐT, email, ảnh, push token, thông báo); giữ lại lịch sử
 *   đặt sân/đánh giá ở dạng ẩn danh để sổ sách và điểm đánh giá của sân không bị sai.
 */
export async function deleteAccount(user: AuthUser, password: string) {
  const doc = await UserModel.findById(user.id).select("+passwordHash");
  if (!doc || doc.status === "deleted") throw new HttpError(404, "Không tìm thấy tài khoản");
  if (!(await verifyPassword(password, doc.passwordHash))) throw new HttpError(400, "Mật khẩu không đúng");

  for (const b of await upcomingBookings({ userId: doc._id })) {
    await cancelBooking(String(b._id), user, "Khách đã xóa tài khoản").catch(() => {});
  }

  const venues = await VenueModel.find({ ownerId: doc._id }, { _id: 1 }).lean();
  if (venues.length) {
    await VenueModel.updateMany({ ownerId: doc._id }, { $set: { status: "hidden" } });
    // Chủ sân hủy được lượt đặt ở sân của mình (kể cả khi đã xác nhận)
    const ownerViewer: AuthUser = { id: user.id, role: "owner" };
    for (const b of await upcomingBookings({ venueId: { $in: venues.map((v) => v._id) } })) {
      await cancelBooking(String(b._id), ownerViewer, "Sân ngừng hoạt động trên Booking Sport").catch(() => {});
    }
  }

  await UserModel.updateOne(
    { _id: doc._id },
    {
      $set: {
        name: DELETED_USER_NAME,
        phone: `deleted-${doc._id}`,
        status: "deleted",
        deletedAt: new Date(),
        passwordHash: await hashPassword(randomBytes(24).toString("hex")),
        pushTokens: [],
        fcmTokens: [],
      },
      $unset: { email: 1, avatarUrl: 1, resetCodeHash: 1, resetCodeExpires: 1 },
      $inc: { tokenVersion: 1 },
    }
  );
  await NotificationModel.deleteMany({ userId: doc._id });
  return { deleted: true, hiddenVenues: venues.length };
}

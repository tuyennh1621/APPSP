import http from "http";
import { createApp } from "./app";
import { connectDb } from "./config/db";
import { env } from "./config/env";
import { expirePendingBookings } from "./modules/bookings/booking.service";
import { initSocket } from "./realtime/socket";
import { UserModel } from "./modules/users/user.model";
import { seedDemo } from "./seed/demo";

async function main() {
  await connectDb();
  if (env.SEED_DEMO) await seedDemo();
  if (env.ADMIN_PHONES.length) {
    // Nâng quyền admin cho các SĐT đã đăng ký (dùng khi chưa có cách tạo admin trên server)
    const res = await UserModel.updateMany(
      { phone: { $in: env.ADMIN_PHONES }, role: { $ne: "admin" } },
      { $set: { role: "admin" }, $inc: { tokenVersion: 1 } }
    );
    if (res.modifiedCount) console.log(`Đã nâng ${res.modifiedCount} tài khoản lên admin`);
  }
  const server = http.createServer(createApp());
  initSocket(server);

  // Dọn booking pending quá hạn mỗi phút
  setInterval(() => {
    expirePendingBookings().catch((err) => console.error("expirePendingBookings", err));
  }, 60_000);

  server.listen(env.PORT, () => console.log(`API listening on :${env.PORT}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

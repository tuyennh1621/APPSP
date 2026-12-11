import http from "http";
import { createApp } from "./app";
import { connectDb } from "./config/db";
import { env } from "./config/env";
import { expirePendingBookings } from "./modules/bookings/booking.service";
import { initSocket } from "./realtime/socket";
import { seedDemo } from "./seed/demo";

async function main() {
  await connectDb();
  if (env.SEED_DEMO) await seedDemo();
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

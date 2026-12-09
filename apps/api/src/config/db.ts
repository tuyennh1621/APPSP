import mongoose from "mongoose";
import { env } from "./env";

export async function connectDb() {
  await mongoose.connect(env.MONGODB_URI);
  // Tạo index (unique, TTL, 2dsphere) khi khởi động. Production có thể tắt autoIndex và chạy syncIndexes() trong migration.
  await mongoose.connection.syncIndexes();
  console.log("MongoDB connected");
}

import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(16, "JWT_SECRET tối thiểu 16 ký tự"),
  JWT_REFRESH_SECRET: z.string().min(16, "JWT_REFRESH_SECRET tối thiểu 16 ký tự"),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL: z.string().default("30d"),
  BOOKING_HOLD_MINUTES: z.coerce.number().default(10),
  /** "true": tạo dữ liệu mẫu (môn, sân, bảng giá) khi server khởi động */
  SEED_DEMO: z.string().optional().transform((v) => v === "true"),
});

export const env = EnvSchema.parse(process.env);

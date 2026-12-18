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
  /** Khách được hủy booking đã xác nhận nếu còn ít nhất N phút tới giờ chơi */
  CANCEL_BEFORE_MINUTES: z.coerce.number().default(120),
  /** Số booking trả tại sân đang chờ xác nhận tối đa mỗi khách */
  MAX_PENDING_BOOKINGS: z.coerce.number().default(3),
  BOOKING_MAX_DAYS_AHEAD: z.coerce.number().default(30),
  /** Danh sách SĐT (phân cách dấu phẩy) được nâng lên admin khi server khởi động */
  ADMIN_PHONES: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",").map((p) => p.trim()).filter(Boolean) : [])),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  /** "true": tạo dữ liệu mẫu (môn, sân, bảng giá) khi server khởi động */
  SEED_DEMO: z.string().optional().transform((v) => v === "true"),
});

export const env = EnvSchema.parse(process.env);

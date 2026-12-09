import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(1),
  BOOKING_HOLD_MINUTES: z.coerce.number().default(10),
});

export const env = EnvSchema.parse(process.env);

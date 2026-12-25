import cors from "cors";
import express from "express";
import helmet from "helmet";
import { errorHandler } from "./middleware/error";
import { apiLimiter } from "./middleware/rate-limit";
import { authRouter } from "./modules/auth/auth.routes";
import { bookingRouter } from "./modules/bookings/booking.routes";
import { userRouter } from "./modules/users/user.routes";
import { venueRouter } from "./modules/venues/venue.routes";
import { notificationRouter } from "./modules/notifications/notification.routes";
import { reviewRouter } from "./modules/reviews/review.routes";
import { uploadRouter } from "./modules/uploads/upload.routes";
import { promotionRouter } from "./modules/promotions/promotion.routes";
import { reportRouter } from "./modules/reports/report.routes";

export function createApp() {
  const app = express();
  // Render đứng sau proxy: lấy IP thật của khách cho rate limit
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/api", apiLimiter);
  app.use("/api/auth", authRouter);
  app.use("/api/users", userRouter);
  app.use("/api", venueRouter);
  app.use("/api", bookingRouter);
  app.use("/api", reviewRouter);
  app.use("/api", notificationRouter);
  app.use("/api", uploadRouter);
  app.use("/api", promotionRouter);
  app.use("/api", reportRouter);
  // TODO: paymentRouter (webhook), reviewRouter, reportRouter

  app.use((_req, res) => res.status(404).json({ message: "Không tìm thấy endpoint" }));
  app.use(errorHandler);
  return app;
}

import cors from "cors";
import express from "express";
import helmet from "helmet";
import { errorHandler } from "./middleware/error";
import { authRouter } from "./modules/auth/auth.routes";
import { bookingRouter } from "./modules/bookings/booking.routes";
import { userRouter } from "./modules/users/user.routes";
import { venueRouter } from "./modules/venues/venue.routes";

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/auth", authRouter);
  app.use("/api/users", userRouter);
  app.use("/api", venueRouter);
  app.use("/api", bookingRouter);
  // TODO: paymentRouter (webhook), reviewRouter, reportRouter

  app.use((_req, res) => res.status(404).json({ message: "Không tìm thấy endpoint" }));
  app.use(errorHandler);
  return app;
}

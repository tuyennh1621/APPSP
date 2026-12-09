import cors from "cors";
import express from "express";
import helmet from "helmet";
import { errorHandler } from "./middleware/error";
import { bookingRouter } from "./modules/bookings/booking.routes";

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/api", bookingRouter);
  // TODO: authRouter, venueRouter, paymentRouter (webhook), reviewRouter, reportRouter

  app.use(errorHandler);
  return app;
}

import { Router } from "express";
import { z } from "zod";
import { CreateBookingSchema, DateString } from "@booking-sport/shared";
import { requireAuth } from "../../middleware/auth";
import { cancelBooking, createBooking, getAvailability } from "./booking.service";

export const bookingRouter = Router();

// Lịch trống của một sân trong ngày
bookingRouter.get("/courts/:courtId/availability", async (req, res, next) => {
  try {
    const date = DateString.parse(req.query.date);
    res.json(await getAvailability(req.params.courtId, date));
  } catch (err) {
    next(err);
  }
});

bookingRouter.post("/bookings", requireAuth, async (req, res, next) => {
  try {
    const input = CreateBookingSchema.parse(req.body);
    res.status(201).json(await createBooking(req.user!.id, input));
  } catch (err) {
    next(err);
  }
});

bookingRouter.post("/bookings/:id/cancel", requireAuth, async (req, res, next) => {
  try {
    const { reason } = z.object({ reason: z.string().max(300).optional() }).parse(req.body ?? {});
    res.json(await cancelBooking(req.params.id, req.user!.id, reason));
  } catch (err) {
    next(err);
  }
});

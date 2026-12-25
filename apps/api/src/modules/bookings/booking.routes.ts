import { Router } from "express";
import {
  CancelBookingSchema,
  CreateBookingSchema,
  DateString,
  MyBookingsQuery,
  ObjectIdString,
  OwnerBookingsQuery,
} from "@booking-sport/shared";
import { requireAuth, requireRole } from "../../middleware/auth";
import { bookingLimiter } from "../../middleware/rate-limit";
import { asyncHandler } from "../../utils/asyncHandler";
import * as bookings from "./booking.service";

export const bookingRouter = Router();

const id = (v: string) => ObjectIdString.parse(v);

// Lịch trống của một sân trong ngày (công khai)
bookingRouter.get(
  "/courts/:courtId/availability",
  asyncHandler(async (req, res) => {
    const date = DateString.parse(req.query.date);
    res.json(await bookings.getAvailability(id(req.params.courtId), date));
  })
);

bookingRouter.post(
  "/bookings",
  requireAuth,
  bookingLimiter,
  asyncHandler(async (req, res) => {
    res.status(201).json(await bookings.createBooking(req.user!, CreateBookingSchema.parse(req.body)));
  })
);

/** Lịch đặt của tôi: scope=upcoming|past|all */
bookingRouter.get(
  "/bookings/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const q = MyBookingsQuery.parse(req.query);
    res.json(await bookings.listMyBookings(req.user!, q.scope, q.page, q.limit));
  })
);

/** Lịch đặt các sân mình quản lý (chủ sân), admin xem tất cả. */
bookingRouter.get(
  "/owner/bookings",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    res.json(await bookings.listOwnerBookings(req.user!, OwnerBookingsQuery.parse(req.query)));
  })
);

bookingRouter.get(
  "/bookings/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await bookings.getBooking(id(req.params.id), req.user!));
  })
);

bookingRouter.post(
  "/bookings/:id/confirm",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await bookings.confirmBooking(id(req.params.id), req.user!));
  })
);

bookingRouter.post(
  "/bookings/:id/cancel",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { reason } = CancelBookingSchema.parse(req.body ?? {});
    res.json(await bookings.cancelBooking(id(req.params.id), req.user!, reason));
  })
);

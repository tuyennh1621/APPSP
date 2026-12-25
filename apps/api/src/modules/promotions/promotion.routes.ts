import { Router } from "express";
import {
  CreatePromotionSchema,
  ObjectIdString,
  PreviewPromotionSchema,
  UpdatePromotionSchema,
  type PromotionPreview,
} from "@booking-sport/shared";
import { requireAuth, requireRole } from "../../middleware/auth";
import { bookingLimiter } from "../../middleware/rate-limit";
import { asyncHandler } from "../../utils/asyncHandler";
import { quoteBooking } from "../bookings/booking.service";
import * as promotions from "./promotion.service";

export const promotionRouter = Router();

/** Khách nhập mã ở màn xác nhận đặt sân: xem trước số tiền giảm (chưa trừ lượt). */
promotionRouter.post(
  "/promotions/preview",
  requireAuth,
  bookingLimiter,
  asyncHandler(async (req, res) => {
    const input = PreviewPromotionSchema.parse(req.body);
    const quote = await quoteBooking(input.courtId, input.date, input.slots);
    const { promo, discount } = await promotions.evaluatePromotion(input.code, req.user!.id, quote.venueId, quote.totalPrice);
    const body: PromotionPreview = {
      code: promo.code,
      name: promo.name,
      totalPrice: quote.totalPrice,
      discount,
      finalPrice: quote.totalPrice - discount,
    };
    res.json(body);
  })
);

promotionRouter.get(
  "/owner/promotions",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    res.json(await promotions.listPromotions(req.user!));
  })
);

promotionRouter.post(
  "/promotions",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    res.status(201).json(await promotions.createPromotion(req.user!, CreatePromotionSchema.parse(req.body)));
  })
);

promotionRouter.patch(
  "/promotions/:id",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    const id = ObjectIdString.parse(req.params.id);
    res.json(await promotions.updatePromotion(req.user!, id, UpdatePromotionSchema.parse(req.body)));
  })
);

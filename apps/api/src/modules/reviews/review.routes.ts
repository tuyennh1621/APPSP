import { Router } from "express";
import { z } from "zod";
import { ObjectIdString, ReviewInputSchema, ReviewReplySchema } from "@booking-sport/shared";
import { requireAuth } from "../../middleware/auth";
import { optionalAuth } from "../../middleware/optional-auth";
import { asyncHandler } from "../../utils/asyncHandler";
import * as reviews from "./review.service";

export const reviewRouter = Router();

const id = (v: string) => ObjectIdString.parse(v);
const Page = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

/** Đánh giá của một sân + thống kê số sao (công khai). */
reviewRouter.get(
  "/venues/:id/reviews",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { page, limit } = Page.parse(req.query);
    res.json(await reviews.listVenueReviews(id(req.params.id), page, limit, req.user));
  })
);

/** Người đặt đánh giá sau khi chơi xong. */
reviewRouter.post(
  "/bookings/:id/review",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.status(201).json(await reviews.createReview(id(req.params.id), req.user!, ReviewInputSchema.parse(req.body)));
  })
);

reviewRouter.post(
  "/reviews/:id/reply",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { text } = ReviewReplySchema.parse(req.body);
    res.json(await reviews.replyReview(id(req.params.id), req.user!, text));
  })
);

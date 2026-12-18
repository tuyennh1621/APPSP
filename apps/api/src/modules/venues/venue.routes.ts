import { Router } from "express";
import { Types } from "mongoose";
import {
  CourtInputSchema,
  CreateVenueSchema,
  ObjectIdString,
  PricingRulesSchema,
  SportInputSchema,
  UpdateCourtSchema,
  UpdateVenueSchema,
  VenueListQuery,
  VenueStatus,
  VenueStatusSchema,
} from "@booking-sport/shared";
import { requireAuth, requireRole } from "../../middleware/auth";
import { optionalAuth } from "../../middleware/optional-auth";
import { asyncHandler } from "../../utils/asyncHandler";
import { HttpError } from "../../utils/errors";
import { SportModel } from "./sport.model";
import * as venues from "./venue.service";

export const venueRouter = Router();

const id = (v: string) => ObjectIdString.parse(v);

// ----- Sports -----

venueRouter.get(
  "/sports",
  asyncHandler(async (_req, res) => {
    res.json(await venues.listSports());
  })
);

venueRouter.post(
  "/sports",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const data = SportInputSchema.parse(req.body);
    try {
      const s = await SportModel.create(data);
      res.status(201).json({ id: String(s._id), name: s.name, icon: s.icon ?? undefined });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw new HttpError(409, "Môn này đã có");
      throw err;
    }
  })
);

// ----- Venues (công khai) -----

venueRouter.get(
  "/venues",
  asyncHandler(async (req, res) => {
    res.json(await venues.listVenues(VenueListQuery.parse(req.query)));
  })
);

venueRouter.get(
  "/venues/:id",
  optionalAuth,
  asyncHandler(async (req, res) => {
    res.json(await venues.getVenue(id(req.params.id), req.user));
  })
);

// ----- Chủ sân / admin -----

/** Sân của tôi (mọi trạng thái). Admin xem được tất cả. */
venueRouter.get(
  "/owner/venues",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    const query = VenueListQuery.parse(req.query);
    const status = VenueStatus.optional().parse(req.query.status || undefined);
    const filter: Record<string, unknown> = req.user!.role === "admin" ? {} : { ownerId: new Types.ObjectId(req.user!.id) };
    if (status) filter.status = status;
    res.json(await venues.listVenues(query, filter));
  })
);

/** Ai đăng nhập cũng đăng ký sân được; khách hàng sẽ thành chủ sân, sân chờ admin duyệt. */
venueRouter.post(
  "/venues",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.status(201).json(await venues.createVenue(req.user!, CreateVenueSchema.parse(req.body)));
  })
);

venueRouter.patch(
  "/venues/:id",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    res.json(await venues.updateVenue(req.user!, id(req.params.id), UpdateVenueSchema.parse(req.body)));
  })
);

/** Admin duyệt / ẩn sân. */
venueRouter.patch(
  "/venues/:id/status",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const { status } = VenueStatusSchema.parse(req.body);
    await venues.setVenueStatus(id(req.params.id), status);
    res.json(await venues.getVenue(req.params.id, req.user));
  })
);

// ----- Courts -----

venueRouter.post(
  "/venues/:id/courts",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    res.status(201).json(await venues.createCourt(req.user!, id(req.params.id), CourtInputSchema.parse(req.body)));
  })
);

venueRouter.patch(
  "/courts/:id",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    res.json(await venues.updateCourt(req.user!, id(req.params.id), UpdateCourtSchema.parse(req.body)));
  })
);

// ----- Pricing -----

venueRouter.get(
  "/courts/:id/pricing-rules",
  asyncHandler(async (req, res) => {
    res.json(await venues.listPricingRules(id(req.params.id)));
  })
);

venueRouter.put(
  "/courts/:id/pricing-rules",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    const { rules } = PricingRulesSchema.parse(req.body);
    res.json(await venues.replacePricingRules(req.user!, id(req.params.id), rules));
  })
);

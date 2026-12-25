import { Router } from "express";
import { ReportQuery } from "@booking-sport/shared";
import { requireAuth, requireRole } from "../../middleware/auth";
import { asyncHandler } from "../../utils/asyncHandler";
import { revenueReport } from "./report.service";

export const reportRouter = Router();

/** Báo cáo doanh thu: chủ sân xem sân của mình, admin xem mọi sân. ?from&to (YYYY-MM-DD, tối đa 92 ngày)&venueId */
reportRouter.get(
  "/owner/reports/revenue",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (req, res) => {
    res.json(await revenueReport(req.user!, ReportQuery.parse(req.query)));
  })
);

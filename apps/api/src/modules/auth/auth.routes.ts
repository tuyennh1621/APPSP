import { Router } from "express";
import { ChangePasswordSchema, LoginSchema, RefreshSchema, RegisterSchema } from "@booking-sport/shared";
import { requireAuth } from "../../middleware/auth";
import { authLimiter } from "../../middleware/rate-limit";
import { asyncHandler } from "../../utils/asyncHandler";
import * as auth from "./auth.service";

export const authRouter = Router();

authRouter.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    res.status(201).json(await auth.register(RegisterSchema.parse(req.body)));
  })
);

authRouter.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    res.json(await auth.login(LoginSchema.parse(req.body)));
  })
);

authRouter.post(
  "/refresh",
  authLimiter,
  asyncHandler(async (req, res) => {
    const { refreshToken } = RefreshSchema.parse(req.body);
    res.json(await auth.refresh(refreshToken));
  })
);

authRouter.post(
  "/logout-all",
  requireAuth,
  asyncHandler(async (req, res) => {
    await auth.logoutAll(req.user!.id);
    res.status(204).end();
  })
);

authRouter.post(
  "/change-password",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = ChangePasswordSchema.parse(req.body);
    res.json(await auth.changePassword(req.user!.id, currentPassword, newPassword));
  })
);

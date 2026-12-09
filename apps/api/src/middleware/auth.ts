import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import type { UserRole } from "@booking-sport/shared";
import { env } from "../config/env";
import { HttpError } from "../utils/errors";

export interface AuthUser {
  id: string;
  role: UserRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /, "");
  if (!token) return next(new HttpError(401, "Chưa đăng nhập"));
  try {
    req.user = jwt.verify(token, env.JWT_SECRET) as AuthUser;
    next();
  } catch {
    next(new HttpError(401, "Token không hợp lệ"));
  }
};

export const requireRole =
  (...roles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new HttpError(403, "Không có quyền"));
    }
    next();
  };

import type { RequestHandler } from "express";
import type { UserRole } from "@booking-sport/shared";
import { verifyAccessToken } from "../modules/auth/token";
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

/**
 * Xác thực access token (Authorization: Bearer <token>).
 * Access token sống ngắn (mặc định 15 phút); khi user bị khóa, refresh sẽ bị từ chối.
 */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /, "");
  if (!token) return next(new HttpError(401, "Chưa đăng nhập"));
  try {
    const p = verifyAccessToken(token);
    req.user = { id: p.sub, role: p.role };
    next();
  } catch {
    next(new HttpError(401, "Token không hợp lệ hoặc đã hết hạn"));
  }
};

export const requireRole =
  (...roles: UserRole[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, "Chưa đăng nhập"));
    if (!roles.includes(req.user.role)) return next(new HttpError(403, "Không có quyền"));
    next();
  };

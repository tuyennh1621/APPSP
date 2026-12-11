import type { RequestHandler } from "express";
import { verifyAccessToken } from "../modules/auth/token";

/** Đọc token nếu có (không bắt buộc). Dùng cho API công khai nhưng trả thêm dữ liệu cho chủ sân/admin. */
export const optionalAuth: RequestHandler = (req, _res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /, "");
  if (token) {
    try {
      const p = verifyAccessToken(token);
      req.user = { id: p.sub, role: p.role };
    } catch {
      // token hỏng/hết hạn: coi như khách
    }
  }
  next();
};

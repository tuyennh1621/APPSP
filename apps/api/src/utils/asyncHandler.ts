import type { NextFunction, Request, RequestHandler, Response } from "express";

/** Bọc handler async để lỗi được chuyển sang errorHandler (Express 4 không tự bắt Promise reject). */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

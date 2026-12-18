import { createHash } from "crypto";
import { Router } from "express";
import type { UploadSignature } from "@booking-sport/shared";
import { env } from "../../config/env";
import { requireAuth, requireRole } from "../../middleware/auth";
import { asyncHandler } from "../../utils/asyncHandler";
import { HttpError } from "../../utils/errors";

export const uploadRouter = Router();

/**
 * Chữ ký để app upload ảnh thẳng lên Cloudinary (ảnh không đi qua server, API secret không rời server).
 * Chữ ký có hiệu lực 1 giờ và chỉ dùng được cho thư mục ảnh sân.
 */
uploadRouter.get(
  "/uploads/signature",
  requireAuth,
  requireRole("owner", "admin"),
  asyncHandler(async (_req, res) => {
    const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret } = env;
    if (!cloudName || !apiKey || !secret) {
      throw new HttpError(503, "Máy chủ chưa cấu hình Cloudinary nên chưa tải ảnh được");
    }
    const folder = "booking-sport/venues";
    const timestamp = Math.floor(Date.now() / 1000);
    // Cloudinary: sha1 của các tham số sắp xếp theo tên, nối với API secret
    const signature = createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${secret}`).digest("hex");
    const body: UploadSignature = { cloudName, apiKey, timestamp, signature, folder };
    res.json(body);
  })
);

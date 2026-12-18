import { Router } from "express";
import { z } from "zod";
import { MarkReadSchema, PushTokenSchema } from "@booking-sport/shared";
import { requireAuth } from "../../middleware/auth";
import { asyncHandler } from "../../utils/asyncHandler";
import { UserModel } from "../users/user.model";
import * as notifications from "./notification.service";

export const notificationRouter = Router();

const Page = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

notificationRouter.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { page, limit } = Page.parse(req.query);
    res.json(await notifications.listNotifications(req.user!.id, page, limit));
  })
);

notificationRouter.get(
  "/notifications/unread-count",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ unread: await notifications.unreadCount(req.user!.id) });
  })
);

/** Đánh dấu đã đọc: gửi ids, hoặc bỏ trống để đọc tất cả. */
notificationRouter.post(
  "/notifications/read",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { ids } = MarkReadSchema.parse(req.body ?? {});
    await notifications.markRead(req.user!.id, ids);
    res.status(204).end();
  })
);

/** Điện thoại đăng ký Expo push token sau khi người dùng cho phép thông báo. */
notificationRouter.post(
  "/users/me/push-tokens",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { token } = PushTokenSchema.parse(req.body);
    // Một token chỉ thuộc về một tài khoản (đổi tài khoản trên cùng máy)
    await UserModel.updateMany({ pushTokens: token }, { $pull: { pushTokens: token } });
    await UserModel.updateOne({ _id: req.user!.id }, { $addToSet: { pushTokens: token } });
    res.status(204).end();
  })
);

notificationRouter.delete(
  "/users/me/push-tokens",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { token } = PushTokenSchema.parse(req.body);
    await UserModel.updateOne({ _id: req.user!.id }, { $pull: { pushTokens: token } });
    res.status(204).end();
  })
);

import { Router } from "express";
import { z } from "zod";
import { AdminUpdateUserSchema, DeleteAccountSchema, UpdateProfileSchema, UserRole, UserStatus } from "@booking-sport/shared";
import { requireAuth, requireRole } from "../../middleware/auth";
import { asyncHandler } from "../../utils/asyncHandler";
import { HttpError, NotFoundError } from "../../utils/errors";
import { deleteAccount } from "./account.service";
import { UserModel, toPublicUser } from "./user.model";

export const userRouter = Router();
userRouter.use(requireAuth);

// ----- Người dùng hiện tại -----

userRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    const user = await UserModel.findById(req.user!.id);
    if (!user) throw new NotFoundError("Không tìm thấy tài khoản");
    res.json(toPublicUser(user));
  })
);

userRouter.patch(
  "/me",
  asyncHandler(async (req, res) => {
    const data = UpdateProfileSchema.parse(req.body);
    try {
      const user = await UserModel.findByIdAndUpdate(req.user!.id, { $set: data }, { returnDocument: "after", runValidators: true });
      if (!user) throw new NotFoundError("Không tìm thấy tài khoản");
      res.json(toPublicUser(user));
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw new HttpError(409, "Email đã được sử dụng");
      throw err;
    }
  })
);

/** Xóa tài khoản (cần nhập lại mật khẩu). */
userRouter.delete(
  "/me",
  asyncHandler(async (req, res) => {
    const { password } = DeleteAccountSchema.parse(req.body ?? {});
    res.json(await deleteAccount(req.user!, password));
  })
);

// ----- Admin -----

const ListQuery = z.object({
  q: z.string().trim().optional(),
  role: UserRole.optional(),
  status: UserStatus.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

userRouter.get(
  "/",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const { q, role, status, page, limit } = ListQuery.parse(req.query);
    const filter: Record<string, unknown> = { status: { $ne: "deleted" } };
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ name: rx }, { phone: rx }, { email: rx }];
    }
    const [items, total] = await Promise.all([
      UserModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      UserModel.countDocuments(filter),
    ]);
    res.json({ items: items.map(toPublicUser), total, page, limit });
  })
);

/** Admin cấp quyền owner/admin hoặc khóa tài khoản. Khóa/đổi quyền sẽ thu hồi refresh token. */
userRouter.patch(
  "/:id",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const data = AdminUpdateUserSchema.parse(req.body);
    if (req.params.id === req.user!.id) throw new HttpError(400, "Không thể tự đổi quyền hoặc khóa chính mình");
    const user = await UserModel.findByIdAndUpdate(
      req.params.id,
      { $set: data, $inc: { tokenVersion: 1 } },
      { returnDocument: "after", runValidators: true }
    );
    if (!user) throw new NotFoundError("Không tìm thấy tài khoản");
    res.json(toPublicUser(user));
  })
);

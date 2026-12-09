import type { AuthResponse, LoginInput, RegisterInput } from "@booking-sport/shared";
import { HttpError } from "../../utils/errors";
import { hashPassword, verifyPassword } from "../../utils/password";
import { UserModel, toPublicUser, type UserDoc } from "../users/user.model";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "./token";

function issueTokens(user: UserDoc): AuthResponse {
  return {
    user: toPublicUser(user),
    accessToken: signAccessToken(String(user._id), user.role as AuthResponse["user"]["role"]),
    refreshToken: signRefreshToken(String(user._id), user.tokenVersion ?? 0),
  };
}

/** Đăng ký luôn tạo tài khoản customer. Owner/admin do admin cấp quyền. */
export async function register(input: RegisterInput): Promise<AuthResponse> {
  const exists = await UserModel.exists({
    $or: [{ phone: input.phone }, ...(input.email ? [{ email: input.email }] : [])],
  });
  if (exists) throw new HttpError(409, "Số điện thoại hoặc email đã được sử dụng");

  try {
    const user = await UserModel.create({
      name: input.name,
      phone: input.phone,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: "customer",
      lastLoginAt: new Date(),
    });
    return issueTokens(user);
  } catch (err) {
    // Hai request đăng ký cùng lúc: unique index chặn bản thứ hai
    if ((err as { code?: number }).code === 11000) {
      throw new HttpError(409, "Số điện thoại hoặc email đã được sử dụng");
    }
    throw err;
  }
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const user = await UserModel.findOne({ phone: input.phone }).select("+passwordHash +tokenVersion");
  // Cùng một thông báo cho sai số điện thoại và sai mật khẩu, tránh dò tài khoản
  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw new HttpError(401, "Số điện thoại hoặc mật khẩu không đúng");
  }
  if (user.status === "blocked") throw new HttpError(403, "Tài khoản đã bị khóa");
  user.lastLoginAt = new Date();
  await user.save();
  return issueTokens(user);
}

/** Đổi refresh token lấy cặp token mới (rotation). */
export async function refresh(refreshToken: string): Promise<AuthResponse> {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new HttpError(401, "Refresh token không hợp lệ hoặc đã hết hạn");
  }
  const user = await UserModel.findById(payload.sub).select("+tokenVersion");
  if (!user || (user.tokenVersion ?? 0) !== payload.tv) {
    throw new HttpError(401, "Phiên đăng nhập đã bị thu hồi");
  }
  if (user.status === "blocked") throw new HttpError(403, "Tài khoản đã bị khóa");
  return issueTokens(user);
}

/** Đăng xuất mọi thiết bị: vô hiệu hóa toàn bộ refresh token đã cấp. */
export async function logoutAll(userId: string) {
  await UserModel.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await UserModel.findById(userId).select("+passwordHash +tokenVersion");
  if (!user) throw new HttpError(404, "Không tìm thấy tài khoản");
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new HttpError(400, "Mật khẩu hiện tại không đúng");
  }
  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1; // đăng xuất các thiết bị khác
  await user.save();
  return issueTokens(user);
}

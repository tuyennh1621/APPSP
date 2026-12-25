import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { maskEmail, type AuthResponse, type LoginInput, type RegisterInput } from "@booking-sport/shared";
import { env } from "../../config/env";
import { sendMail } from "../../utils/mailer";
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
  if (user.status !== "active") throw new HttpError(403, "Tài khoản đã bị khóa");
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
  if (user.status !== "active") throw new HttpError(403, "Tài khoản đã bị khóa");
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

// ---------- Quên mật khẩu ----------

const RESET_TTL_MIN = 15;
const RESET_MAX_ATTEMPTS = 5;
const RESEND_AFTER_SEC = 60;

const hashCode = (userId: string, code: string) =>
  createHmac("sha256", env.JWT_SECRET).update(`${userId}:${code}`).digest("hex");

/**
 * Gửi mã 6 số tới email của tài khoản. Trả về email đã che một phần để app hiển thị.
 * Tài khoản chưa có email thì báo rõ để khách liên hệ chủ sân/admin.
 */
export async function requestPasswordReset(phone: string) {
  const user = await UserModel.findOne({ phone, status: "active" }).select("+resetRequestedAt");
  // Không tiết lộ số điện thoại có tồn tại hay không
  if (!user) return { sent: false, emailHint: null as string | null };
  if (!user.email) {
    throw new HttpError(400, "Tài khoản này chưa có email nên không gửi được mã. Vui lòng liên hệ hỗ trợ.");
  }
  if (user.resetRequestedAt && Date.now() - user.resetRequestedAt.getTime() < RESEND_AFTER_SEC * 1000) {
    throw new HttpError(429, "Vui lòng chờ 1 phút rồi gửi lại mã");
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  user.set({
    resetCodeHash: hashCode(String(user._id), code),
    resetCodeExpires: new Date(Date.now() + RESET_TTL_MIN * 60_000),
    resetAttempts: 0,
    resetRequestedAt: new Date(),
  });
  await user.save();
  await sendMail(
    user.email,
    `Mã đặt lại mật khẩu Booking Sport: ${code}`,
    `Mã đặt lại mật khẩu của bạn là ${code}. Mã có hiệu lực trong ${RESET_TTL_MIN} phút.\nNếu bạn không yêu cầu, hãy bỏ qua email này.`,
    `<p>Mã đặt lại mật khẩu Booking Sport của bạn:</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>Mã có hiệu lực trong ${RESET_TTL_MIN} phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>`
  );
  return { sent: true, emailHint: maskEmail(user.email) };
}

export async function resetPassword(phone: string, code: string, newPassword: string): Promise<AuthResponse> {
  const user = await UserModel.findOne({ phone, status: "active" }).select(
    "+resetCodeHash +resetCodeExpires +resetAttempts +tokenVersion"
  );
  const invalid = new HttpError(400, "Mã không đúng hoặc đã hết hạn");
  if (!user || !user.resetCodeHash || !user.resetCodeExpires) throw invalid;
  if (user.resetCodeExpires.getTime() < Date.now() || (user.resetAttempts ?? 0) >= RESET_MAX_ATTEMPTS) {
    throw new HttpError(400, "Mã đã hết hạn hoặc nhập sai quá nhiều lần. Vui lòng gửi mã mới.");
  }
  const expected = Buffer.from(user.resetCodeHash, "hex");
  const actual = Buffer.from(hashCode(String(user._id), code), "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await UserModel.updateOne({ _id: user._id }, { $inc: { resetAttempts: 1 } });
    throw invalid;
  }
  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1; // đăng xuất mọi thiết bị
  user.set({ resetCodeHash: undefined, resetCodeExpires: undefined, resetAttempts: 0 });
  await user.save();
  return issueTokens(user);
}

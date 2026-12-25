import { z } from "zod";
import { UserRole } from "./common";

/** Số điện thoại di động VN, chấp nhận 0xxx / 84xxx / +84xxx, chuẩn hóa về 0xxxxxxxxx. */
export const VnPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s.-]/g, "").replace(/^(\+?84)/, "0"))
  .pipe(z.string().regex(/^0(3|5|7|8|9)\d{8}$/, "Số điện thoại không hợp lệ"));

export const Password = z
  .string()
  .min(8, "Mật khẩu tối thiểu 8 ký tự")
  .max(72, "Mật khẩu tối đa 72 ký tự")
  .regex(/[A-Za-z]/, "Mật khẩu phải có chữ")
  .regex(/\d/, "Mật khẩu phải có số");

export const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(80, "Họ tên quá dài"),
  phone: VnPhone,
  email: z.string().trim().toLowerCase().email("Email không hợp lệ").optional(),
  password: Password,
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  phone: VnPhone,
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const RefreshSchema = z.object({ refreshToken: z.string().min(1) });

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: Password,
});

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  avatarUrl: z.string().url().optional(),
});

export const UserStatus = z.enum(["active", "blocked"]);
export type UserStatus = z.infer<typeof UserStatus>;

export const AdminUpdateUserSchema = z
  .object({ role: UserRole.optional(), status: UserStatus.optional() })
  .refine((v) => v.role || v.status, "Cần role hoặc status");

export const FcmTokenSchema = z.object({ token: z.string().min(10) });

export interface PublicUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  avatarUrl?: string;
  role: UserRole;
  status: UserStatus;
}

export interface AuthResponse {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

export const ForgotPasswordSchema = z.object({ phone: VnPhone });

export const ResetPasswordSchema = z.object({
  phone: VnPhone,
  code: z.string().trim().regex(/^\d{6}$/, "Mã gồm 6 chữ số"),
  newPassword: Password,
});

export const DeleteAccountSchema = z.object({
  password: z.string().min(1, "Nhập mật khẩu để xác nhận"),
});

/** "tuyen.nguyen@gmail.com" -> "tu*****@gmail.com" */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 2)}${"*".repeat(Math.max(3, name.length - 2))}@${domain}`;
}

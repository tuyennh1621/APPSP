import assert from "node:assert/strict";
import { test } from "node:test";
import { DeleteAccountSchema, ResetPasswordSchema, maskEmail } from "@booking-sport/shared";

test("che email khi hiển thị nơi nhận mã", () => {
  assert.equal(maskEmail("tuyen.nguyen@gmail.com"), "tu**********@gmail.com");
  assert.equal(maskEmail("ab@x.vn"), "ab***@x.vn");
});

test("mã đặt lại mật khẩu phải đủ 6 số và mật khẩu mới đủ mạnh", () => {
  const ok = { phone: "0912345678", code: "012345", newPassword: "Matkhau123" };
  assert.equal(ResetPasswordSchema.safeParse(ok).success, true);
  assert.equal(ResetPasswordSchema.safeParse({ ...ok, code: "12345" }).success, false);
  assert.equal(ResetPasswordSchema.safeParse({ ...ok, newPassword: "abc" }).success, false);
});

test("xóa tài khoản bắt buộc nhập mật khẩu", () => {
  assert.equal(DeleteAccountSchema.safeParse({}).success, false);
  assert.equal(DeleteAccountSchema.safeParse({ password: "x" }).success, true);
});

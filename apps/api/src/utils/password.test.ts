import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, verifyPassword } from "./password.ts";

test("hash rồi verify đúng mật khẩu", async () => {
  const stored = await hashPassword("Sportbook123");
  assert.match(stored, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.equal(await verifyPassword("Sportbook123", stored), true);
});

test("sai mật khẩu thì verify trả false", async () => {
  const stored = await hashPassword("Sportbook123");
  assert.equal(await verifyPassword("sportbook123", stored), false);
});

test("mỗi lần hash có salt khác nhau", async () => {
  const [a, b] = await Promise.all([hashPassword("abc12345"), hashPassword("abc12345")]);
  assert.notEqual(a, b);
});

test("chuỗi lưu sai định dạng thì trả false, không ném lỗi", async () => {
  assert.equal(await verifyPassword("x", "not-a-hash"), false);
  assert.equal(await verifyPassword("x", "bcrypt$aa$bb"), false);
});

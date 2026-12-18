import assert from "node:assert/strict";
import { test } from "node:test";
import { CreateBookingSchema, areContiguous } from "@booking-sport/shared";

test("các slot liền nhau thì hợp lệ, kể cả gửi lộn thứ tự", () => {
  assert.equal(
    areContiguous([
      { start: "19:00", end: "20:00" },
      { start: "18:00", end: "19:00" },
    ]),
    true
  );
});

test("slot 90 phút liền nhau", () => {
  assert.equal(
    areContiguous([
      { start: "17:30", end: "19:00" },
      { start: "19:00", end: "20:30" },
    ]),
    true
  );
});

test("các slot bị ngắt quãng thì không hợp lệ", () => {
  assert.equal(
    areContiguous([
      { start: "17:00", end: "18:00" },
      { start: "19:00", end: "20:00" },
    ]),
    false
  );
});

test("mặc định trả tại sân, từ chối danh sách slot rỗng và ID sân sai", () => {
  const ok = CreateBookingSchema.parse({ courtId: "a".repeat(24), date: "2026-12-20", slots: ["18:00"] });
  assert.equal(ok.paymentMethod, "pay_at_venue");
  assert.equal(CreateBookingSchema.safeParse({ courtId: "a".repeat(24), date: "2026-12-20", slots: [] }).success, false);
  assert.equal(CreateBookingSchema.safeParse({ courtId: "abc", date: "2026-12-20", slots: ["18:00"] }).success, false);
});

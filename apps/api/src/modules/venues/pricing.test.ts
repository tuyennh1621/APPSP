import assert from "node:assert/strict";
import { test } from "node:test";
import { PricingRulesSchema, findPricingConflicts } from "@booking-sport/shared";
import { vnNow } from "../../utils/time.ts";

const rule = (daysOfWeek: number[], startTime: string, endTime: string, price = 200000, slotMinutes = 60) => ({
  daysOfWeek,
  startTime,
  endTime,
  slotMinutes,
  price,
});

test("bảng giá hợp lệ: ngày thường và cuối tuần khác giá, nối tiếp nhau", () => {
  const r = PricingRulesSchema.safeParse({
    rules: [
      rule([1, 2, 3, 4, 5], "05:00", "17:00", 150000),
      rule([1, 2, 3, 4, 5], "17:00", "22:00", 300000),
      rule([0, 6], "05:00", "24:00", 350000),
    ],
  });
  assert.equal(r.success, true);
});

test("phát hiện hai khung giờ chồng nhau trong cùng ngày", () => {
  const conflicts = findPricingConflicts([rule([1, 2], "17:00", "21:00"), rule([2, 3], "20:00", "22:00")]);
  assert.equal(conflicts.length, 1);
  assert.match(conflicts[0], /T3/);
});

test("hai khung giờ chạm nhau (17:00 kết thúc, 17:00 bắt đầu) không tính là chồng", () => {
  assert.deepEqual(findPricingConflicts([rule([1], "05:00", "17:00"), rule([1], "17:00", "22:00")]), []);
});

test("cùng giờ nhưng khác ngày thì không chồng", () => {
  assert.deepEqual(findPricingConflicts([rule([1], "17:00", "22:00"), rule([6], "17:00", "22:00")]), []);
});

test("từ chối khung không chia hết cho độ dài slot", () => {
  const r = PricingRulesSchema.safeParse({ rules: [rule([1], "17:00", "21:30", 200000, 60)] });
  assert.equal(r.success, false);
});

test("từ chối giờ kết thúc trước giờ bắt đầu và giá âm", () => {
  assert.equal(PricingRulesSchema.safeParse({ rules: [rule([1], "22:00", "17:00")] }).success, false);
  assert.equal(PricingRulesSchema.safeParse({ rules: [rule([1], "17:00", "18:00", -1)] }).success, false);
});

test("vnNow quy đổi đúng sang giờ Việt Nam (UTC+7)", () => {
  // 17:30 UTC ngày 10/12 = 00:30 ngày 11/12 ở Việt Nam
  assert.deepEqual(vnNow(new Date("2026-12-10T17:30:00Z")), { date: "2026-12-11", minutes: 30 });
});

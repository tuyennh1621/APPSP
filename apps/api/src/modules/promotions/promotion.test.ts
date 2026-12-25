import assert from "node:assert/strict";
import { test } from "node:test";
import { CreatePromotionSchema, computeDiscount, describePromotion } from "@booking-sport/shared";
import { promotionState } from "./promotion.service.ts";
import { dateRange, slotsPerWeekday } from "../reports/report.service.ts";

test("giảm theo %: làm tròn xuống 1.000đ và chặn bởi mức tối đa", () => {
  assert.equal(computeDiscount({ type: "percent", value: 15 }, 250_000), 37_000);
  assert.equal(computeDiscount({ type: "percent", value: 50, maxDiscount: 50_000 }, 300_000), 50_000);
});

test("giảm số tiền cố định không vượt quá tổng đơn", () => {
  assert.equal(computeDiscount({ type: "fixed", value: 30_000 }, 200_000), 30_000);
  assert.equal(computeDiscount({ type: "fixed", value: 300_000 }, 200_000), 200_000);
});

test("trạng thái mã theo ngày và số lượt", () => {
  const base = { active: true, startsAt: "2026-12-20", endsAt: "2026-12-31", usageLimit: 10, usedCount: 0 };
  assert.equal(promotionState(base, "2026-12-19"), "scheduled");
  assert.equal(promotionState(base, "2026-12-25"), "running");
  assert.equal(promotionState(base, "2027-01-01"), "ended");
  assert.equal(promotionState({ ...base, usedCount: 10 }, "2026-12-25"), "exhausted");
  assert.equal(promotionState({ ...base, active: false }, "2026-12-25"), "disabled");
  assert.equal(promotionState({ ...base, usageLimit: null, usedCount: 999 }, "2026-12-25"), "running");
});

test("kiểm tra dữ liệu tạo mã", () => {
  const ok = { code: "tet2027", name: "Tết 2027", type: "percent", value: 20, startsAt: "2027-01-20", endsAt: "2027-02-10" };
  const parsed = CreatePromotionSchema.parse(ok);
  assert.equal(parsed.code, "TET2027");
  assert.equal(CreatePromotionSchema.safeParse({ ...ok, value: 120 }).success, false);
  assert.equal(CreatePromotionSchema.safeParse({ ...ok, endsAt: "2027-01-01" }).success, false);
  assert.equal(CreatePromotionSchema.safeParse({ ...ok, code: "có dấu" }).success, false);
});

test("mô tả mã cho khách", () => {
  assert.equal(
    describePromotion({ type: "percent", value: 20, maxDiscount: 50_000, minOrder: 200_000 }),
    "Giảm 20%, tối đa 50.000đ cho đơn từ 200.000đ"
  );
});

test("báo cáo: dải ngày và số khung mở bán theo thứ", () => {
  assert.deepEqual(dateRange("2026-12-30", "2027-01-02"), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  const perDay = slotsPerWeekday([
    { daysOfWeek: [1, 2, 3, 4, 5], startTime: "05:00", endTime: "17:00", slotMinutes: 60 },
    { daysOfWeek: [1, 2, 3, 4, 5], startTime: "17:00", endTime: "23:00", slotMinutes: 60 },
    { daysOfWeek: [0, 6], startTime: "05:30", endTime: "23:30", slotMinutes: 90 },
  ]);
  assert.deepEqual(perDay, [12, 18, 18, 18, 18, 18, 12]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { ReviewInputSchema, shortName } from "@booking-sport/shared";
import { bookingEnded } from "./review.service.ts";

test("rút gọn tên người đánh giá", () => {
  assert.equal(shortName("Nguyễn Văn Tuyến"), "Tuyến N.");
  assert.equal(shortName("  Tuyến  "), "Tuyến");
  assert.equal(shortName(""), "Khách");
});

test("chỉ đánh giá khi đã hết giờ chơi (giờ VN)", () => {
  const now = { date: "2026-12-18", minutes: 20 * 60 };
  assert.equal(bookingEnded("2026-12-18", "20:00", now), true);
  assert.equal(bookingEnded("2026-12-18", "21:00", now), false);
  assert.equal(bookingEnded("2026-12-17", "23:00", now), true);
  assert.equal(bookingEnded("2026-12-19", "06:00", now), false);
});

test("số sao phải từ 1 đến 5", () => {
  assert.equal(ReviewInputSchema.safeParse({ rating: 0 }).success, false);
  assert.equal(ReviewInputSchema.safeParse({ rating: 6 }).success, false);
  assert.equal(ReviewInputSchema.safeParse({ rating: 5, comment: "Sân đẹp" }).success, true);
});

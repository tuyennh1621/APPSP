import { Schema, model } from "mongoose";

/**
 * Mỗi slot đã đặt (hoặc đang giữ) là một document.
 * Unique index (courtId, date, slot) đảm bảo hai request đặt cùng slot
 * thì chỉ một request insert thành công, request còn lại nhận lỗi E11000.
 *
 * expiresAt chỉ có khi booking đang pending. TTL index tự xóa lock hết hạn;
 * document không có expiresAt (booking đã confirmed) thì không bị TTL xóa.
 */
const slotLockSchema = new Schema(
  {
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    date: { type: String, required: true },
    slot: { type: String, required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking", required: true, index: true },
    expiresAt: { type: Date },
  },
  { timestamps: true }
);

slotLockSchema.index({ courtId: 1, date: 1, slot: 1 }, { unique: true });
slotLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const SlotLockModel = model("SlotLock", slotLockSchema);

import { Schema, model, InferSchemaType } from "mongoose";

/**
 * Template khung giờ + giá. Không lưu sẵn từng TimeSlot theo ngày:
 * lịch trống = slot sinh từ pricingRules trừ đi slotLocks của ngày đó.
 */
const pricingRuleSchema = new Schema(
  {
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true, index: true },
    daysOfWeek: { type: [Number], required: true }, // 0 = Chủ nhật ... 6 = Thứ 7
    startTime: { type: String, required: true }, // "17:00"
    endTime: { type: String, required: true }, // "22:00"
    slotMinutes: { type: Number, default: 60 },
    price: { type: Number, required: true }, // VND / slot
  },
  { timestamps: true }
);

export type PricingRule = InferSchemaType<typeof pricingRuleSchema>;
export const PricingRuleModel = model("PricingRule", pricingRuleSchema);

import { Schema, model } from "mongoose";

const promotionSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true },
    type: { type: String, enum: ["percent", "fixed"], required: true },
    value: { type: Number, required: true },
    maxDiscount: Number,
    minOrder: { type: Number, default: 0 },
    /** null = áp dụng mọi sân (do admin tạo) */
    venueId: { type: Schema.Types.ObjectId, ref: "Venue", default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    startsAt: { type: String, required: true }, // YYYY-MM-DD giờ VN
    endsAt: { type: String, required: true },
    usageLimit: { type: Number, default: null },
    perUserLimit: { type: Number, default: 1 },
    usedCount: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const PromotionModel = model("Promotion", promotionSchema);

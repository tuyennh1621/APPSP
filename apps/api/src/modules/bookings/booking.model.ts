import { Schema, model, InferSchemaType } from "mongoose";

const bookingSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    venueId: { type: Schema.Types.ObjectId, ref: "Venue", required: true, index: true },
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    date: { type: String, required: true }, // "YYYY-MM-DD" theo giờ VN
    slots: { type: [String], required: true }, // ["18:00", "19:00"], luôn liền nhau
    startTime: { type: String, required: true }, // "18:00"
    endTime: { type: String, required: true }, // "20:00"
    totalPrice: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    finalPrice: { type: Number, required: true },
    promotionId: { type: Schema.Types.ObjectId, ref: "Promotion" },
    promotionCode: String,
    paymentMethod: { type: String, enum: ["pay_at_venue", "online"], default: "pay_at_venue" },
    note: String,
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled", "completed"],
      default: "pending",
    },
    // Chỉ booking thanh toán online mới có hạn giữ chỗ. Trả tại sân giữ chỗ tới khi chủ sân xác nhận/từ chối.
    expiresAt: { type: Date },
    confirmedAt: Date,
    cancelledAt: Date,
    cancelledBy: { type: String, enum: ["customer", "owner", "system"] },
    cancelReason: String,
  },
  { timestamps: true }
);

bookingSchema.index({ courtId: 1, date: 1 });
bookingSchema.index({ venueId: 1, date: 1, startTime: 1 });
bookingSchema.index({ userId: 1, date: -1 });
bookingSchema.index({ status: 1, expiresAt: 1 });

export type Booking = InferSchemaType<typeof bookingSchema>;
export const BookingModel = model("Booking", bookingSchema);

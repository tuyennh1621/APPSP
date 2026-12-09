import { Schema, model, InferSchemaType } from "mongoose";

const bookingSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    venueId: { type: Schema.Types.ObjectId, ref: "Venue", required: true, index: true },
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    date: { type: String, required: true }, // "YYYY-MM-DD" theo giờ VN
    slots: { type: [String], required: true }, // ["18:00", "19:00"]
    totalPrice: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    finalPrice: { type: Number, required: true },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled", "completed"],
      default: "pending",
    },
    expiresAt: { type: Date }, // hạn giữ chỗ khi pending
    cancelledAt: Date,
    cancelReason: String,
  },
  { timestamps: true }
);

bookingSchema.index({ courtId: 1, date: 1 });
bookingSchema.index({ status: 1, expiresAt: 1 });

export type Booking = InferSchemaType<typeof bookingSchema>;
export const BookingModel = model("Booking", bookingSchema);

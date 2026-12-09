import { Schema, model } from "mongoose";

const paymentSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking", required: true, index: true },
    provider: { type: String, required: true }, // momo | vnpay | zalopay | cash ...
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ["pending", "succeeded", "failed", "refunded"],
      default: "pending",
    },
    // Unique để webhook gửi lặp không tạo thanh toán trùng
    transactionId: { type: String, unique: true, sparse: true },
    raw: Schema.Types.Mixed,
  },
  { timestamps: true }
);

export const PaymentModel = model("Payment", paymentSchema);

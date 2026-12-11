import { Schema, model, InferSchemaType } from "mongoose";

const venueSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    address: { type: String, required: true },
    description: String,
    phone: String,
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    sportIds: [{ type: Schema.Types.ObjectId, ref: "Sport" }],
    images: { type: [String], default: [] }, // Cloudinary URLs
    openTime: { type: String, default: "05:00" },
    closeTime: { type: String, default: "23:00" },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    status: { type: String, enum: ["pending", "active", "hidden"], default: "pending", index: true },
  },
  { timestamps: true }
);

venueSchema.index({ location: "2dsphere" });

export type Venue = InferSchemaType<typeof venueSchema>;
export const VenueModel = model("Venue", venueSchema);

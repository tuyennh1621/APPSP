import { Schema, model, InferSchemaType } from "mongoose";

const courtSchema = new Schema(
  {
    venueId: { type: Schema.Types.ObjectId, ref: "Venue", required: true, index: true },
    sportId: { type: Schema.Types.ObjectId, ref: "Sport", required: true },
    name: { type: String, required: true },
    status: { type: String, enum: ["active", "maintenance"], default: "active" },
  },
  { timestamps: true }
);

export type Court = InferSchemaType<typeof courtSchema>;
export const CourtModel = model("Court", courtSchema);

import { Schema, model } from "mongoose";

const sportSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    icon: String,
  },
  { timestamps: true }
);

export const SportModel = model("Sport", sportSchema);

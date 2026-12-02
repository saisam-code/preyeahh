import mongoose from "mongoose";

export const careerDomainSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
    description: { type: String, default: "", trim: true },
    icon: { type: String, default: "" },
    color: { type: String, default: "#176b3a" },
    displayOrder: { type: Number, default: 0, index: true },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

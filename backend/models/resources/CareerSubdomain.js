import mongoose from "mongoose";

export const careerSubdomainSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    domainId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    branchId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    displayOrder: { type: Number, default: 0 },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

careerSubdomainSchema.index(
  { domainId: 1, slug: 1 },
  { unique: true, name: "domain_slug_unique" }
);

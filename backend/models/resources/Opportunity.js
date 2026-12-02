import mongoose from "mongoose";

export const opportunitySchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["EXAM", "OPPORTUNITY"], required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, default: "", trim: true, lowercase: true, maxlength: 220 },
    category: { type: String, required: true, trim: true },
    domainIds: { type: [mongoose.Schema.Types.ObjectId], default: [], index: true },
    subdomainIds: { type: [mongoose.Schema.Types.ObjectId], default: [], index: true },
    roleIds: { type: [mongoose.Schema.Types.ObjectId], default: [], index: true },
    branchTags: { type: [String], default: [], index: true },
    organizer: { type: String, default: "", trim: true },
    mode: { type: String, enum: ["online", "offline", "hybrid"], default: "online" },
    applyUrl: { type: String, default: "", trim: true },
    sourceName: { type: String, default: "", trim: true },
    sourceUrl: { type: String, default: "", trim: true },
    geography: { type: String, default: "", trim: true },
    checkedAt: { type: Date, default: null },
    verificationStatus: {
      type: String,
      enum: ["UNVERIFIED", "PENDING_REVIEW", "VERIFIED", "NEEDS_UPDATE", "REJECTED", "EXPIRED"],
      default: "UNVERIFIED",
      index: true,
    },
    reviewer: { type: mongoose.Schema.Types.ObjectId, default: null },
    lastUpdated: { type: Date, default: null },
    startDate: { type: Date, default: null },
    deadline: { type: Date, default: null },
    educationLevels: { type: [String], default: [] },
    eligibility: { type: String, default: "", maxlength: 1500 },
    cost: { type: String, default: "", maxlength: 500 },
    description: { type: String, default: "", maxlength: 3000 },
    dedupeKey: { type: String, required: true, unique: true },
    isActive: { type: Boolean, default: true, index: true },
    isArchived: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

opportunitySchema.index({ kind: 1, deadline: 1, isActive: 1 });

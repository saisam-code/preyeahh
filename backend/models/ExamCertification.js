import mongoose from "mongoose";

const sourceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 180 },
    url: { type: String, required: true, trim: true, maxlength: 2048 },
    type: {
      type: String,
      enum: ["OFFICIAL_GOVERNMENT", "UNIVERSITY", "PROFESSIONAL_BODY", "OTHER"],
      required: true,
    },
    claim: { type: String, required: true, trim: true, maxlength: 1000 },
    checkedAt: { type: Date, required: true },
  },
  { _id: false }
);

export const examCertificationSchema = new mongoose.Schema(
  {
    catalogType: { type: String, enum: ["EXAM", "CERTIFICATION"], required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 220 },
    category: { type: String, required: true, trim: true, maxlength: 120 },
    organizer: { type: String, default: "", trim: true, maxlength: 180 },
    summary: { type: String, required: true, trim: true, maxlength: 3000 },
    eligibility: { type: String, default: "", trim: true, maxlength: 1500 },
    officialUrl: { type: String, default: "", trim: true, maxlength: 2048 },
    sources: { type: [sourceSchema], default: [] },
    cmsStatus: {
      type: String,
      enum: ["DRAFT", "PENDING_REVIEW", "REJECTED", "PUBLISHED"],
      default: "DRAFT",
      index: true,
    },
    cmsCreatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null, index: true },
    cmsUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    cmsSubmittedAt: { type: Date, default: null },
    cmsReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    cmsReviewedAt: { type: Date, default: null },
    cmsReviewNotes: { type: String, default: "", maxlength: 3000 },
    isActive: { type: Boolean, default: false, index: true },
    verification: {
      status: {
        type: String,
        enum: ["UNVERIFIED", "PENDING_REVIEW", "VERIFIED", "NEEDS_UPDATE", "REJECTED"],
        default: "UNVERIFIED",
      },
      checkedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

examCertificationSchema.index({ slug: 1 }, { unique: true });
examCertificationSchema.index({ catalogType: 1, cmsStatus: 1, title: 1 });

export default mongoose.models.ExamCertification ||
  mongoose.model("ExamCertification", examCertificationSchema);

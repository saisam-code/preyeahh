import mongoose from "mongoose";

const moderationCaseSchema = new mongoose.Schema(
  {
    reportId: { type: mongoose.Schema.Types.ObjectId, ref: "UserReport", default: null, index: true },
    reportedUserId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    status: { type: String, enum: ["OPEN", "UNDER_REVIEW", "ESCALATED", "DECIDED", "APPEAL_PENDING", "CLOSED"], default: "OPEN", index: true },
    reason: { type: String, required: true },
    evidence: { type: [mongoose.Schema.Types.Mixed], default: [] },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null, index: true },
  },
  { timestamps: true }
);

const moderationActionSchema = new mongoose.Schema(
  {
    caseId: { type: mongoose.Schema.Types.ObjectId, ref: "ModerationCase", required: true, index: true },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true, index: true },
    action: { type: String, enum: ["NO_ACTION", "WARNING", "CONTENT_REMOVAL", "ACCOUNT_RESTRICTED", "ACCOUNT_SUSPENDED"], required: true },
    decisionNotes: { type: String, required: true, trim: true, maxlength: 3000 },
  },
  { timestamps: true }
);

const appealSchema = new mongoose.Schema(
  {
    caseId: { type: mongoose.Schema.Types.ObjectId, ref: "ModerationCase", required: true, index: true },
    appellantId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    reason: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: ["PENDING", "APPROVED", "REJECTED"], default: "PENDING", index: true },
    decisionNotes: { type: String, default: "", maxlength: 3000 },
  },
  { timestamps: true }
);

const guideVerificationSchema = new mongoose.Schema(
  {
    guideId: { type: mongoose.Schema.Types.ObjectId, ref: "Guide", required: true, index: true },
    status: { type: String, enum: ["SUBMITTED", "UNDER_REVIEW", "VERIFIED", "REJECTED", "SUSPENDED", "EXPIRED"], default: "SUBMITTED", index: true },
    documents: { type: [String], default: [] },
    reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    reviewNotes: { type: String, default: "", maxlength: 3000 },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);
guideVerificationSchema.index({ guideId: 1, createdAt: -1 });

export const ModerationCase = mongoose.model("ModerationCase", moderationCaseSchema);
export const ModerationAction = mongoose.model("ModerationAction", moderationActionSchema);
export const Appeal = mongoose.model("Appeal", appealSchema);
export const GuideVerification = mongoose.model("GuideVerification", guideVerificationSchema);

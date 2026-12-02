import mongoose from "mongoose";

const experienceProfileSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, unique: true, index: true },
    theme: { type: String, enum: ["light", "dark", "system"], default: "system" },
    accentColor: { type: String, default: "#176b3a" },
    visualIntensity: { type: String, enum: ["calm", "standard", "expressive"], default: "standard" },
    layoutPreference: { type: String, enum: ["compact", "comfortable"], default: "comfortable" },
    motionPreference: { type: String, enum: ["full", "reduced"], default: "full" },
    visibleSections: { type: [String], default: [] },
    navPriorities: { type: [String], default: [] },
    interests: { type: [String], default: [] },
    strengths: { type: [String], default: [] },
    learningPreferences: { type: [String], default: [] },
    personalizationEnabled: { type: Boolean, default: true },
    aiSuggestionsEnabled: { type: Boolean, default: true },
    proposedConfig: { type: mongoose.Schema.Types.Mixed, default: null },
    lastStudentApproval: { type: Date, default: null },
  },
  { timestamps: true }
);

const studentSkillSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    skillId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    skillNameSnapshot: { type: String, required: true, trim: true },
    proficiency: { type: String, enum: ["beginner", "intermediate", "advanced"], default: "beginner" },
    source: { type: String, enum: ["SELF_REPORTED", "PROJECT", "EXPERIMENT", "ASSESSMENT", "GUIDE"], default: "SELF_REPORTED" },
  },
  { timestamps: true }
);
studentSkillSchema.index({ student: 1, skillNameSnapshot: 1 }, { unique: true });

const consentRecordSchema = new mongoose.Schema(
  {
    subjectStudent: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    grantedBy: { type: mongoose.Schema.Types.ObjectId, required: true },
    granteeRole: { type: String, enum: ["PARENT", "GUIDE", "INSTITUTION"], required: true },
    scope: { type: [String], default: [] },
    status: { type: String, enum: ["PENDING", "ACTIVE", "REVOKED", "EXPIRED"], default: "PENDING", index: true },
    expiresAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const guardianPermissionSchema = new mongoose.Schema(
  {
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "Parent", required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    permissions: {
      milestones: { type: Boolean, default: false },
      attendance: { type: Boolean, default: false },
      performance: { type: Boolean, default: false },
      goals: { type: Boolean, default: false },
      timeline: { type: Boolean, default: false },
      counselorMessaging: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);
guardianPermissionSchema.index({ parent: 1, student: 1 }, { unique: true });

const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true, index: true },
    role: { type: String, enum: ["student", "parent", "guide", "institution", "admin"], required: true },
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: false },
    quietHoursStart: { type: String, default: "" },
    quietHoursEnd: { type: String, default: "" },
    categories: { type: [String], default: [] },
  },
  { timestamps: true }
);

const notificationSchema = new mongoose.Schema(
  {
    recipientId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    recipientRole: { type: String, enum: ["student", "parent", "guide", "institution", "admin"], required: true },
    category: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    dedupeKey: { type: String, required: true },
    status: { type: String, enum: ["PENDING", "DELIVERED", "READ", "DISMISSED"], default: "PENDING", index: true },
    scheduledAt: { type: Date, default: Date.now },
    deliveredAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);
notificationSchema.index({ recipientId: 1, status: 1, scheduledAt: -1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true });

const opportunitySaveSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    opportunityId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    opportunityTitleSnapshot: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["INTERESTED", "SAVED", "PREPARING", "APPLIED", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED", "WITHDRAWN", "EXPIRED"],
      default: "SAVED",
      index: true,
    },
  },
  { timestamps: true }
);
opportunitySaveSchema.index({ student: 1, opportunityId: 1 }, { unique: true });

export const ExperienceProfile = mongoose.model("ExperienceProfile", experienceProfileSchema);
export const StudentSkill = mongoose.model("StudentSkill", studentSkillSchema);
export const ConsentRecord = mongoose.model("ConsentRecord", consentRecordSchema);
export const GuardianPermission = mongoose.model("GuardianPermission", guardianPermissionSchema);
export const Notification = mongoose.model("Notification", notificationSchema);
export const NotificationPreference = mongoose.model("NotificationPreference", notificationPreferenceSchema);
export const OpportunitySave = mongoose.model("OpportunitySave", opportunitySaveSchema);

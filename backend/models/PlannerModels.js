import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: "", maxlength: 1000 },
    category: { type: String, default: "Skill development", index: true },
    priority: { type: String, enum: ["Critical", "High", "Medium", "Low"], default: "Medium" },
    status: { type: String, enum: ["Not Started", "In Progress", "Completed", "Postponed", "Skipped", "Cancelled"], default: "Not Started", index: true },
    scheduledDate: { type: String, default: "", index: true },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },
    durationMinutes: { type: Number, default: 45, min: 15, max: 480 },
    timezone: { type: String, default: "UTC" },
    isApproved: { type: Boolean, default: false, index: true },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    relatedCareerGoalId: { type: mongoose.Schema.Types.ObjectId, default: null },
    relatedSkillId: { type: mongoose.Schema.Types.ObjectId, default: null },
    relatedMilestoneId: { type: mongoose.Schema.Types.ObjectId, default: null },
    relatedOpportunityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    aiGenerated: { type: Boolean, default: false },
    revision: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);
taskSchema.index({ student: 1, status: 1, scheduledDate: 1 });

const milestoneSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: "", maxlength: 1000 },
    goalId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    timeHorizon: { type: String, enum: ["Next Milestone", "3 Months", "6 Months", "1 Year", "3 Years", "Long-term Target"], default: "Next Milestone" },
    targetDate: { type: Date, default: null },
    status: { type: String, enum: ["Not Started", "In Progress", "Completed", "Paused"], default: "Not Started", index: true },
    completedAt: { type: Date, default: null },
    evidenceIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    revision: { type: Number, default: 0 },
  },
  { timestamps: true }
);
milestoneSchema.index({ student: 1, status: 1, targetDate: 1 });

const scheduleSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    status: { type: String, enum: ["PROPOSED", "APPROVED", "REJECTED", "SUPERSEDED"], default: "PROPOSED", index: true },
    version: { type: Number, default: 1 },
    periodStart: { type: String, required: true },
    periodEnd: { type: String, required: true },
    timezone: { type: String, default: "UTC" },
    proposedTasks: { type: [mongoose.Schema.Types.Mixed], default: [] },
    unscheduledTasks: { type: [mongoose.Schema.Types.Mixed], default: [] },
    explanation: { type: [String], default: [] },
    approvedAt: { type: Date, default: null },
    approvedTaskIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  },
  { timestamps: true }
);
scheduleSchema.index({ student: 1, status: 1, periodStart: 1 });

const plannerProfileSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, unique: true, index: true },
    timezone: { type: String, default: "UTC" },
    weeklyHoursAvailable: { type: Number, default: 14, min: 0, max: 168 },
    preferredWorkingHours: { type: String, default: "Evening" },
    restDays: { type: [Number], default: [0] },
    dailyLoadCapMinutes: { type: Number, default: 120, min: 15, max: 720 },
  },
  { timestamps: true }
);

const plannerReviewSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    periodType: { type: String, enum: ["Weekly", "Monthly"], default: "Weekly" },
    periodDate: { type: Date, required: true },
    tasksCompleted: { type: Number, default: 0 },
    tasksPostponed: { type: Number, default: 0 },
    learningHours: { type: Number, default: 0 },
    reflectionNotes: { type: String, default: "", maxlength: 2000 },
  },
  { timestamps: true }
);

export const PlannerTask = mongoose.model("PlannerTask", taskSchema);
export const PlannerMilestone = mongoose.model("PlannerMilestone", milestoneSchema);
export const PlannerSchedule = mongoose.model("PlannerSchedule", scheduleSchema);
export const PlannerProfile = mongoose.model("PlannerProfile", plannerProfileSchema);
export const PlannerReview = mongoose.model("PlannerReview", plannerReviewSchema);

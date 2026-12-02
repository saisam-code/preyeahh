import mongoose from "mongoose";

const institutionEventSchema = new mongoose.Schema(
  {
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    category: { type: String, default: "Other", trim: true },
    description: { type: String, default: "", maxlength: 3000 },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, default: null },
    registrationDeadline: { type: Date, default: null },
    location: { type: String, default: "", trim: true },
    mode: { type: String, enum: ["online", "offline", "hybrid"], default: "offline" },
    eligibility: { type: String, default: "", maxlength: 1500 },
    capacity: { type: Number, default: null, min: 0 },
    status: { type: String, enum: ["DRAFT", "PUBLISHED", "CANCELLED", "COMPLETED", "ARCHIVED"], default: "DRAFT", index: true },
  },
  { timestamps: true }
);
institutionEventSchema.index({ institutionId: 1, status: 1, startAt: 1 });

const institutionClubSchema = new mongoose.Schema(
  {
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", maxlength: 2000 },
    status: { type: String, enum: ["DRAFT", "ACTIVE", "ARCHIVED"], default: "ACTIVE", index: true },
  },
  { timestamps: true }
);
institutionClubSchema.index({ institutionId: 1, name: 1 }, { unique: true });

const institutionWorkshopSchema = new mongoose.Schema(
  {
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, default: "", maxlength: 3000 },
    startAt: { type: Date, required: true },
    endAt: { type: Date, default: null },
    capacity: { type: Number, default: null, min: 0 },
    status: { type: String, enum: ["DRAFT", "PUBLISHED", "CANCELLED", "COMPLETED", "ARCHIVED"], default: "DRAFT", index: true },
  },
  { timestamps: true }
);

const institutionAnnouncementSchema = new mongoose.Schema(
  {
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    audience: { type: String, enum: ["ALL_STUDENTS", "ACTIVE_MEMBERS", "PENDING_MEMBERS", "GUIDES"], default: "ALL_STUDENTS" },
    priority: { type: String, enum: ["LOW", "NORMAL", "HIGH", "URGENT"], default: "NORMAL" },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);
institutionAnnouncementSchema.index({ institutionId: 1, expiresAt: 1, createdAt: -1 });

const eventRegistrationSchema = new mongoose.Schema(
  {
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    eventId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    status: { type: String, enum: ["REGISTERED", "WAITLISTED", "CANCELLED", "ATTENDED", "NO_SHOW"], default: "REGISTERED", index: true },
  },
  { timestamps: true }
);
eventRegistrationSchema.index({ institutionId: 1, eventId: 1, studentId: 1 }, { unique: true });
eventRegistrationSchema.index({ studentId: 1, status: 1 });

const clubMemberSchema = new mongoose.Schema(
  {
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    clubId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    role: { type: String, enum: ["MEMBER", "LEAD", "MENTOR"], default: "MEMBER" },
    status: { type: String, enum: ["PENDING", "ACTIVE", "REMOVED"], default: "PENDING", index: true },
  },
  { timestamps: true }
);
clubMemberSchema.index({ institutionId: 1, clubId: 1, studentId: 1 }, { unique: true });

export const InstitutionEvent = mongoose.model("InstitutionEvent", institutionEventSchema);
export const InstitutionClub = mongoose.model("InstitutionClub", institutionClubSchema);
export const InstitutionWorkshop = mongoose.model("InstitutionWorkshop", institutionWorkshopSchema);
export const InstitutionAnnouncement = mongoose.model("InstitutionAnnouncement", institutionAnnouncementSchema);
export const EventRegistration = mongoose.model("EventRegistration", eventRegistrationSchema);
export const ClubMember = mongoose.model("ClubMember", clubMemberSchema);

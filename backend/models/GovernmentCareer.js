import mongoose from "mongoose";
import { verificationMetadataSchema } from "./CareerIntelligence.js";
import { normalizeEducationStages } from "../constants/educationStages.js";

/**
 * Government Job Syllabus Paper Schema
 */
const syllabusSubjectSchema = new mongoose.Schema(
  {
    subjectName: { type: String, required: true },
    weightageMarks: { type: Number, default: 0 },
    topics: [
      {
        topicName: { type: String, required: true },
        subtopics: { type: [String], default: [] },
      },
    ],
  },
  { _id: false }
);

const syllabusPaperSchema = new mongoose.Schema(
  {
    paperName: { type: String, required: true },
    durationMinutes: { type: Number, default: null },
    totalMarks: { type: Number, default: null },
    questionType: {
      type: String,
      enum: ["Objective (MCQ)", "Descriptive / Written", "Skill / Practical Test", "Interview / Viva"],
      default: undefined,
    },
    negativeMarking: { type: String, default: "" },
    languages: { type: [String], default: [] },
    subjects: [syllabusSubjectSchema],
  },
  { _id: false }
);

/**
 * Government Career & Job Role Schema
 */
export const governmentJobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    domainId: { type: mongoose.Schema.Types.ObjectId, ref: "CareerDomain", default: null, index: true },
    subdomainId: { type: mongoose.Schema.Types.ObjectId, ref: "CareerSubdomain", default: null, index: true },
    examIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Opportunity" }],
    category: {
      type: String,
      required: true,
      enum: [
        "Civil Services & Administration",
        "Banking & Finance",
        "Railways",
        "Defence & Paramilitary",
        "Staff Selection Commission",
        "Education & Research",
        "Engineering & Technical",
        "Medical & Healthcare",
        "State Government Jobs",
        "Public Sector Undertakings",
        "Other Government Careers",
      ],
      index: true,
    },
    subCategory: { type: String, default: "" },
    level: {
      type: String,
      enum: ["Central Government", "State Government", "Public Sector Undertaking (PSU)", "Judiciary", "Autonomous Body"],
      default: undefined,
      index: true,
    },
    stateName: { type: String, default: "", index: true },
    department: { type: String, required: true },
    ministry: { type: String, default: "" },
    group: {
      type: String,
      enum: ["Group A", "Group B", "Group C", "Group D", "Officer Cadre", "Executive"],
      default: undefined,
    },
    gazettedStatus: {
      type: String,
      enum: ["Gazetted", "Non-Gazetted"],
      default: undefined,
    },
    tenureType: {
      type: String,
      enum: ["Permanent", "Contractual", "Deputation", "Short Service Commission"],
      default: undefined,
    },
    overview: { type: String, required: true },
    responsibilities: { type: [String], default: [] },
    workEnvironment: { type: String, default: "" },
    postingLocations: { type: String, default: "" },
    transferPolicy: { type: String, default: "" },

    // Eligibility Criteria
    eligibility: {
      minimumEducation: {
        type: String,
        enum: [
          "Class 10",
          "Class 12",
          "Diploma",
          "Bachelor's Degree",
          "Master's Degree",
          "PhD",
          "MBBS",
          "B.Tech / B.E.",
          "LLB",
          "B.Ed / D.El.Ed",
          "Any Graduate",
        ],
        required: true,
        index: true,
      },
      requiredSpecialization: { type: String, default: "" },
      minAge: { type: Number, default: null },
      maxAge: { type: Number, default: null },
      ageRelaxations: [
        {
          category: { type: String }, // e.g. "OBC: 3 years", "SC/ST: 5 years", "PwD: 10 years"
          relaxationYears: { type: Number },
        },
      ],
      finalYearEligible: { type: Boolean, default: null },
      nationality: { type: String, default: "" },
      physicalStandards: {
        required: { type: Boolean, default: null },
        minHeightMaleCm: { type: Number, default: null },
        minHeightFemaleCm: { type: Number, default: null },
        chestMaleCm: { type: String, default: "" },
        visualAcuity: { type: String, default: "" },
        physicalEfficiencyTest: { type: String, default: "" },
        notes: { type: String, default: "" },
      },
      medicalStandards: { type: String, default: "" },
      experienceRequired: { type: String, default: "" },
    },

    // Examination & Selection Procedure
    examination: {
      examName: { type: String, required: true },
      conductingBody: {
        type: String,
        enum: [
          "UPSC",
          "SSC",
          "IBPS",
          "SBI",
          "RBI",
          "RRB",
          "NTA",
          "State PSC",
          "Indian Army / Navy / Air Force",
          "Public Sector Board",
          "Other Official Body",
        ],
        required: true,
      },
      selectionStages: { type: [String], default: [] },
      examFrequency: { type: String, default: "" },
      attemptsAllowed: {
        general: { type: mongoose.Schema.Types.Mixed, default: null },
        obc: { type: mongoose.Schema.Types.Mixed, default: null },
        scSt: { type: mongoose.Schema.Types.Mixed, default: null },
      },
    },

    // Detailed Multi-Level Syllabus
    syllabus: {
      overview: { type: String, default: "" },
      officialSyllabusUrl: { type: String, default: "" },
      papers: [syllabusPaperSchema],
    },

    // Salary Structure & 7th CPC Matrix
    salary: {
      payLevel: { type: String, default: "" },
      payScale: { type: String, default: "" },
      basicPay: { type: Number, default: null },
      gradePay: { type: Number, default: null },
      approxGrossMonthly: {
        classXCity: { type: Number, default: null },
        classYCity: { type: Number, default: null },
        classZCity: { type: Number, default: null },
      },
      approxInHandMonthly: {
        min: { type: Number, default: null },
        max: { type: Number, default: null },
      },
      allowances: { type: [String], default: [] },
      benefits: { type: [String], default: [] },
      deductionsBreakdown: { type: String, default: "" },
      cityVariationNote: { type: String, default: "" },
    },

    // Career Growth & Promotion Ladder
    careerProgression: [
      {
        levelOrder: { type: Number, required: true },
        designation: { type: String, required: true },
        typicalTimeYears: { type: String, default: "" },
        payLevel: { type: String, default: "" },
      },
    ],

    // Education Stages relevance for discovery
    educationStages: {
      type: [String],
      default: [],
      set: normalizeEducationStages,
      index: true,
    },

    // Verification & Official Transparency
    verification: {
      sourceName: { type: String, default: "" },
      sourceUrl: { type: String, default: "" },
      status: {
        type: String,
        enum: ["VERIFIED OFFICIAL", "AWAITING VERIFICATION", "OUTDATED", "ARCHIVED"],
        default: "AWAITING VERIFICATION",
      },
      lastVerifiedDate: { type: Date, default: null },
      recruitmentYear: { type: String, default: "" },
      verifiedByAdmin: { type: String, default: "" },
    },

    cmsStatus: {
      type: String,
      enum: ["DRAFT", "PENDING_REVIEW", "REJECTED", "PUBLISHED"],
      default: "DRAFT",
      index: true,
    },
    cmsSources: { type: [mongoose.Schema.Types.Mixed], default: [] },
    cmsCreatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null, index: true },
    cmsUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    cmsSubmittedAt: { type: Date, default: null },
    cmsReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    cmsReviewedAt: { type: Date, default: null },
    cmsReviewNotes: { type: String, default: "", maxlength: 3000 },
    isActive: { type: Boolean, default: false },
    popularityScore: { type: Number, default: 0 },
  },
  { timestamps: true }
);

governmentJobSchema.index({ category: 1, "eligibility.minimumEducation": 1 });
governmentJobSchema.index({ "examination.examName": 1 });

/**
 * Official Government Recruitment Notification Schema
 */
export const governmentNotificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    jobRole: { type: mongoose.Schema.Types.ObjectId, ref: "GovernmentJob", default: null },
    category: { type: String, required: true, index: true },
    conductingBody: { type: String, required: true },
    notificationNumber: { type: String, default: "" },
    recruitmentYear: { type: String, default: "" },
    totalVacancies: { type: Number, default: null },
    officialNotificationPdfUrl: { type: String, default: "" },
    applyOnlineUrl: { type: String, default: "" },
    officialWebsiteUrl: { type: String, default: "" },

    importantDates: {
      notificationDate: { type: Date, default: null },
      applicationStartDate: { type: Date, default: null },
      applicationEndDate: { type: Date, default: null },
      admitCardReleaseDate: { type: Date, default: null },
      examDate: { type: Date, default: null },
      resultDate: { type: Date, default: null },
    },

    status: {
      type: String,
      enum: [
        "UPCOMING",
        "APPLICATIONS_OPEN",
        "APPLICATIONS_CLOSED",
        "EXAM_SCHEDULED",
        "RESULTS_DECLARED",
        "ARCHIVED",
      ],
      default: undefined,
      index: true,
    },

    eligibilitySummary: { type: String, required: true },
    ageLimitSummary: { type: String, required: true },
    applicationFee: { type: String, default: "" },

    verification: {
      sourceName: { type: String, default: "" },
      sourceUrl: { type: String, default: "" },
      status: {
        type: String,
        enum: ["VERIFIED OFFICIAL", "AWAITING VERIFICATION", "OUTDATED", "ARCHIVED"],
        default: "AWAITING VERIFICATION",
      },
      lastVerifiedDate: { type: Date, default: null },
    },
    cmsStatus: {
      type: String,
      enum: ["DRAFT", "PENDING_REVIEW", "REJECTED", "PUBLISHED"],
      default: "DRAFT",
      index: true,
    },
    cmsSources: { type: [mongoose.Schema.Types.Mixed], default: [] },
    cmsCreatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null, index: true },
    cmsUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    cmsSubmittedAt: { type: Date, default: null },
    cmsReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    cmsReviewedAt: { type: Date, default: null },
    cmsReviewNotes: { type: String, default: "", maxlength: 3000 },
    isActive: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const GovernmentJob = mongoose.model("GovernmentJob", governmentJobSchema);
export const GovernmentNotification = mongoose.model("GovernmentNotification", governmentNotificationSchema);

import mongoose from "mongoose";

export const careerRoleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 180 },
    branch: { type: String, default: "", trim: true, uppercase: true },
    branchIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Branch" }],
    domain: { type: String, default: "", trim: true },
    type: { type: String, enum: ["core", "non-core", "general", ""], default: "general" },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    domainId: { type: mongoose.Schema.Types.ObjectId, ref: "CareerDomain", default: null, index: true },
    subdomainId: { type: mongoose.Schema.Types.ObjectId, ref: "CareerSubdomain", default: null, index: true },
    branchTags: { type: [String], default: [], index: true },
    educationStages: { type: [String], default: [] },
    category: {
      type: String,
      enum: ["Conventional", "Unconventional", "Emerging", "Creative", "Sports & Performing Arts"],
      default: "Conventional",
      index: true,
    },
    guidance: {
      overview: { type: String, default: "" },
      steps: { type: [String], default: [] },
      skills: { type: [String], default: [] },
      resources: { type: [String], default: [] },
    },
    reality: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    experiments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    verification: { type: mongoose.Schema.Types.Mixed, default: () => ({ status: "UNVERIFIED" }) },
    isPublished: { type: Boolean, default: false, index: true },
    isArchived: { type: Boolean, default: false, index: true },
    createdBy: { type: mongoose.Schema.Types.Mixed, default: null },
    editHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

careerRoleSchema.index(
  { subdomainId: 1, slug: 1 },
  { unique: true, partialFilterExpression: { institution: null } }
);
careerRoleSchema.index({ title: "text", description: "text" });

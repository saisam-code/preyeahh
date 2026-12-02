import mongoose from "mongoose";

export const resourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    type: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true, unique: true },
    provider: { type: String, default: "", trim: true },
    tags: { type: [String], default: [] },
    technology: { type: mongoose.Schema.Types.Mixed, default: [] },
    domainIds: { type: [mongoose.Schema.Types.ObjectId], default: [], index: true },
    subdomainIds: { type: [mongoose.Schema.Types.ObjectId], default: [], index: true },
    roleIds: { type: [mongoose.Schema.Types.ObjectId], default: [], index: true },
    skills: { type: [String], default: [] },
    difficulty: { type: String, enum: ["beginner", "intermediate", "advanced", "all"], default: "all" },
    educationStages: { type: [String], default: [] },
    isPublished: { type: Boolean, default: true, index: true },
    isActive: { type: Boolean, default: true, index: true },
    isArchived: { type: Boolean, default: false, index: true },
    views: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.Mixed, default: null },
    editHistory: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

resourceSchema.index({ title: "text", description: "text", tags: "text" });

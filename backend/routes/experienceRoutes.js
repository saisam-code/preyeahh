import express from "express";
import { protect, authorize } from "../middleware/auth.js";
import { ExperienceProfile } from "../models/UserDomainModels.js";
import { getOrCreateExperienceProfile } from "../services/experienceConfigService.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = express.Router();

router.use(protect, authorize("student"));

router.get("/profile", asyncHandler(async (req, res) => {
  const result = await getOrCreateExperienceProfile(req.user.doc);
  res.status(200).json(new ApiResponse(200, result, "Experience profile fetched"));
}));

router.put("/profile", asyncHandler(async (req, res) => {
  const allowed = [
    "theme",
    "accentColor",
    "visualIntensity",
    "layoutPreference",
    "motionPreference",
    "visibleSections",
    "navPriorities",
    "interests",
    "strengths",
    "learningPreferences",
    "personalizationEnabled",
    "aiSuggestionsEnabled",
  ];
  const update = {};
  for (const field of allowed) {
    if (req.body[field] !== undefined) update[field] = req.body[field];
  }
  if (update.accentColor && !/^#[0-9a-f]{6}$/i.test(update.accentColor)) {
    throw ApiError.badRequest("accentColor must be a six-digit hex color");
  }
  const profile = await ExperienceProfile.findOneAndUpdate(
    { student: req.user.id },
    { $set: update },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  const result = await getOrCreateExperienceProfile(req.user.doc);
  res.status(200).json(new ApiResponse(200, { profile, config: result.config }, "Experience profile updated"));
}));

router.post("/profile/reset", asyncHandler(async (req, res) => {
  const profile = await ExperienceProfile.findOneAndUpdate(
    { student: req.user.id },
    {
      $set: {
        theme: "system",
        accentColor: "#176b3a",
        visualIntensity: "standard",
        layoutPreference: "comfortable",
        motionPreference: "full",
        visibleSections: [],
        navPriorities: [],
        personalizationEnabled: true,
        aiSuggestionsEnabled: true,
        proposedConfig: null,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const result = await getOrCreateExperienceProfile(req.user.doc);
  res.status(200).json(new ApiResponse(200, { profile, config: result.config }, "Experience profile reset"));
}));

export default router;

import express from "express";
import { protect, authorize } from "../middleware/auth.js";
import { requirePermission } from "../middleware/rbac.js";
import {
  ModerationCase,
  ModerationAction,
  Appeal,
  GuideVerification,
} from "../models/ModerationModels.js";
import { UserReport, UserBlock } from "../models/SafetyAndOutcomes.js";
import ApiResponse from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = express.Router();

router.use(protect);

router.get("/reports", authorize("admin"), asyncHandler(async (req, res) => {
  const data = await UserReport.find().sort({ createdAt: -1 }).limit(100).lean();
  res.status(200).json(new ApiResponse(200, data, "Safety reports fetched"));
}));

router.post("/reports/:reportId/case", authorize("admin"), asyncHandler(async (req, res) => {
  const report = await UserReport.findById(req.params.reportId);
  if (!report) throw ApiError.notFound("Report not found");
  const existing = await ModerationCase.findOne({ reportId: report._id });
  if (existing) {
    return res.status(200).json(new ApiResponse(200, existing, "Moderation case already exists"));
  }
  const moderationCase = await ModerationCase.create({
    reportId: report._id,
    reportedUserId: report.reportedUser,
    reason: report.reason,
  });
  report.status = "UNDER_REVIEW";
  await report.save();
  res.status(201).json(new ApiResponse(201, moderationCase, "Moderation case created"));
}));

router.post("/cases/:caseId/actions", authorize("admin"), requirePermission("moderation", "decide"), asyncHandler(async (req, res) => {
  const moderationCase = await ModerationCase.findById(req.params.caseId);
  if (!moderationCase) throw ApiError.notFound("Moderation case not found");
  if (!req.body.action || !req.body.decisionNotes) {
    throw ApiError.badRequest("Action and decisionNotes are required");
  }
  const action = await ModerationAction.create({
    caseId: moderationCase._id,
    adminId: req.user.id,
    action: req.body.action,
    decisionNotes: req.body.decisionNotes,
  });
  moderationCase.status = "DECIDED";
  await moderationCase.save();
  res.status(201).json(new ApiResponse(201, action, "Moderation decision recorded"));
}));

router.post("/cases/:caseId/appeal", asyncHandler(async (req, res) => {
  const moderationCase = await ModerationCase.findById(req.params.caseId);
  if (!moderationCase) throw ApiError.notFound("Moderation case not found");
  if (!req.body.reason) throw ApiError.badRequest("Appeal reason is required");
  const appeal = await Appeal.create({
    caseId: moderationCase._id,
    appellantId: req.user.id,
    reason: req.body.reason,
  });
  moderationCase.status = "APPEAL_PENDING";
  await moderationCase.save();
  res.status(201).json(new ApiResponse(201, appeal, "Appeal submitted"));
}));

router.post("/guide-verifications", authorize("guide"), asyncHandler(async (req, res) => {
  const verification = await GuideVerification.findOneAndUpdate(
    { guideId: req.user.id },
    {
      $set: {
        status: "SUBMITTED",
        documents: Array.isArray(req.body.documents) ? req.body.documents.slice(0, 20) : [],
        reviewNotes: "",
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  req.user.doc.verificationStatus = "SUBMITTED";
  await req.user.doc.save();
  res.status(200).json(new ApiResponse(200, verification, "Guide verification submitted"));
}));

router.put("/guide-verifications/:guideId", authorize("admin"), asyncHandler(async (req, res) => {
  const allowed = ["UNDER_REVIEW", "VERIFIED", "REJECTED", "SUSPENDED", "EXPIRED"];
  if (!allowed.includes(req.body.status)) throw ApiError.badRequest("Invalid verification status");
  const verification = await GuideVerification.findOneAndUpdate(
    { guideId: req.params.guideId },
    {
      $set: {
        status: req.body.status,
        reviewerId: req.user.id,
        reviewNotes: String(req.body.reviewNotes || "").slice(0, 3000),
        expiresAt: req.body.expiresAt || null,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.status(200).json(new ApiResponse(200, verification, "Guide verification updated"));
}));

router.post("/blocks", asyncHandler(async (req, res) => {
  if (!req.body.blockedUserId) throw ApiError.badRequest("blockedUserId is required");
  if (String(req.body.blockedUserId) === String(req.user.id)) {
    throw ApiError.badRequest("You cannot block yourself");
  }
  const block = await UserBlock.findOneAndUpdate(
    { blocker: req.user.id, blockedUser: req.body.blockedUserId },
    { $set: { reason: String(req.body.reason || "").slice(0, 500) } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.status(200).json(new ApiResponse(200, block, "User blocked"));
}));

export default router;

import express from "express";
import { protect, authorize } from "../middleware/auth.js";
import { requireInstitutionScope } from "../middleware/institutionScope.js";
import {
  InstitutionEvent,
  InstitutionClub,
  InstitutionWorkshop,
  InstitutionAnnouncement,
  EventRegistration,
  ClubMember,
} from "../models/InstitutionEcosystemModels.js";
import ApiResponse from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { InstitutionMembership } from "../models/Institution.js";

const router = express.Router();
router.use(protect, authorize("institution"), requireInstitutionScope);

async function listPaginated(model, req, res, extraFilter = {}) {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const filter = { institutionId: req.institutionId, ...extraFilter };
  if (req.query.status) filter.status = req.query.status;
  const [data, total] = await Promise.all([
    model.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    model.countDocuments(filter),
  ]);
  res.status(200).json(new ApiResponse(200, data, "Records fetched", {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  }));
}

router.get("/events", (req, res) => listPaginated(InstitutionEvent, req, res));
router.post("/events", asyncHandler(async (req, res) => {
  const event = await InstitutionEvent.create({
    ...req.body,
    institutionId: req.institutionId,
  });
  res.status(201).json(new ApiResponse(201, event, "Institution event created"));
}));

router.get("/clubs", (req, res) => listPaginated(InstitutionClub, req, res));
router.post("/clubs", asyncHandler(async (req, res) => {
  if (!req.body.name) throw ApiError.badRequest("Club name is required");
  const club = await InstitutionClub.create({
    institutionId: req.institutionId,
    name: req.body.name,
    description: req.body.description || "",
  });
  res.status(201).json(new ApiResponse(201, club, "Institution club created"));
}));

router.get("/workshops", (req, res) => listPaginated(InstitutionWorkshop, req, res));
router.post("/workshops", asyncHandler(async (req, res) => {
  if (!req.body.title || !req.body.startAt) throw ApiError.badRequest("Workshop title and startAt are required");
  const workshop = await InstitutionWorkshop.create({
    ...req.body,
    institutionId: req.institutionId,
  });
  res.status(201).json(new ApiResponse(201, workshop, "Institution workshop created"));
}));

router.get("/announcements", (req, res) => listPaginated(InstitutionAnnouncement, req, res));
router.post("/announcements", asyncHandler(async (req, res) => {
  if (!req.body.title || !req.body.body) throw ApiError.badRequest("Title and body are required");
  const announcement = await InstitutionAnnouncement.create({
    institutionId: req.institutionId,
    title: req.body.title,
    body: req.body.body,
    audience: req.body.audience || "ALL_STUDENTS",
    priority: req.body.priority || "NORMAL",
    expiresAt: req.body.expiresAt || null,
  });
  res.status(201).json(new ApiResponse(201, announcement, "Institution announcement created"));
}));

router.get("/registrations", asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const filter = { institutionId: req.institutionId };
  if (req.query.eventId) filter.eventId = req.query.eventId;
  if (req.query.status) filter.status = req.query.status;
  const [data, total] = await Promise.all([
    EventRegistration.find(filter).populate("studentId", "name email branch").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    EventRegistration.countDocuments(filter),
  ]);
  res.status(200).json(new ApiResponse(200, data, "Registrations fetched", { page, limit, total }));
}));

router.get("/analytics", asyncHandler(async (req, res) => {
  const institutionId = req.institutionId;
  const [activeMembers, pendingMembers, events, clubs, workshops, announcements] = await Promise.all([
    InstitutionMembership.countDocuments({ institution: institutionId, status: "ACTIVE" }),
    InstitutionMembership.countDocuments({ institution: institutionId, status: "PENDING" }),
    InstitutionEvent.countDocuments({ institutionId, status: "PUBLISHED" }),
    InstitutionClub.countDocuments({ institutionId, status: "ACTIVE" }),
    InstitutionWorkshop.countDocuments({ institutionId, status: "PUBLISHED" }),
    InstitutionAnnouncement.countDocuments({ institutionId }),
  ]);
  res.status(200).json(new ApiResponse(200, {
    activeMembers,
    pendingMembers,
    activeEvents: events,
    activeClubs: clubs,
    publishedWorkshops: workshops,
    announcements,
  }, "Institution analytics fetched"));
}));

export { ClubMember };
export default router;

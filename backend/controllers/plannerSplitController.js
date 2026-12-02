import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  PlannerTask,
  PlannerSchedule,
  PlannerProfile,
  PlannerMilestone,
  PlannerReview,
} from "../models/PlannerModels.js";
import { createScheduleProposal } from "../services/planner/scheduleGenerationService.js";

export const getPlannerProfile = asyncHandler(async (req, res) => {
  const profile = await PlannerProfile.findOneAndUpdate(
    { student: req.user.id },
    { $setOnInsert: { student: req.user.id } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.status(200).json(new ApiResponse(200, profile, "Planner profile fetched"));
});

export const updatePlannerProfile = asyncHandler(async (req, res) => {
  const allowed = ["timezone", "weeklyHoursAvailable", "preferredWorkingHours", "restDays", "dailyLoadCapMinutes"];
  const update = {};
  for (const field of allowed) {
    if (req.body[field] !== undefined) update[field] = req.body[field];
  }
  const profile = await PlannerProfile.findOneAndUpdate(
    { student: req.user.id },
    { $set: update },
    { upsert: true, new: true, runValidators: true }
  );
  res.status(200).json(new ApiResponse(200, profile, "Planner profile updated"));
});

export const listPlannerTasks = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const filter = { student: req.user.id, deletedAt: null };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) filter.scheduledDate = req.query.date;
  const [data, total] = await Promise.all([
    PlannerTask.find(filter).sort({ scheduledDate: 1, startTime: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    PlannerTask.countDocuments(filter),
  ]);
  res.status(200).json(new ApiResponse(200, data, "Planner tasks fetched", {
    page, limit, total, totalPages: Math.ceil(total / limit),
  }));
});

export const addPlannerTask = asyncHandler(async (req, res) => {
  if (!req.body.title) throw ApiError.badRequest("Task title is required");
  const task = await PlannerTask.create({
    ...req.body,
    student: req.user.id,
  });
  res.status(201).json(new ApiResponse(201, task, "Planner task created"));
});

export const generatePlannerSchedule = asyncHandler(async (req, res) => {
  const profile = await PlannerProfile.findOne({ student: req.user.id }).lean();
  if (!profile) throw ApiError.badRequest("Create a planner profile first");
  const periodStart = req.body.periodStart;
  const periodEnd = req.body.periodEnd;
  if (!periodStart || !periodEnd) throw ApiError.badRequest("periodStart and periodEnd are required");
  const tasks = await PlannerTask.find({
    student: req.user.id,
    deletedAt: null,
    isCompleted: false,
  }).lean();
  const schedule = await createScheduleProposal({
    studentId: req.user.id,
    tasks,
    availability: profile,
    timezone: profile.timezone,
    periodStart,
    periodEnd,
  });
  res.status(201).json(new ApiResponse(201, schedule, "Planner schedule proposed"));
});

export const approvePlannerSchedule = asyncHandler(async (req, res) => {
  const schedule = await PlannerSchedule.findOne({ _id: req.params.scheduleId, student: req.user.id });
  if (!schedule) throw ApiError.notFound("Schedule not found");
  if (schedule.status !== "PROPOSED") throw ApiError.conflict("Only proposed schedules can be approved");

  const selectedIds = Array.isArray(req.body.approvedTaskIds) ? req.body.approvedTaskIds : [];
  const selectedTitles = new Set(
    schedule.proposedTasks
      .filter((task) => selectedIds.length === 0 || selectedIds.includes(String(task._id)))
      .map((task) => task.title)
  );

  await PlannerTask.updateMany(
    { student: req.user.id, title: { $in: [...selectedTitles] }, isCompleted: false },
    { $set: { isApproved: true } }
  );
  schedule.status = "APPROVED";
  schedule.approvedAt = new Date();
  schedule.approvedTaskIds = selectedIds;
  await schedule.save();
  res.status(200).json(new ApiResponse(200, schedule, "Planner schedule approved"));
});

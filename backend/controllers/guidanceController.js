import Guidance from "../models/Guidance.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import { contributorSnapshot, recordContentEdit } from "../utils/contentAuthorization.js";
import { getGuideRoleQuery, requireGuideRole } from "../utils/guideScope.js";
import { findCareerRoleById, getGuideCatalogRoleModel } from "../repositories/catalogRepository.js";

// GET /api/guidance?branch=CSE&role=<id> — public, powers admin/guide guidance tables
export const getGuidance = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user?.role === "guide") {
    const assignedRoleIds = (await getGuideCatalogRoleModel(req.user.doc).find(getGuideRoleQuery(req.user.doc)).distinct("_id")).map(String);
    if (req.query.role && !assignedRoleIds.includes(String(req.query.role))) {
      throw ApiError.forbidden("This role is not assigned to your guide account");
    }
    filter.role = { $in: assignedRoleIds };
  } else if (req.query.branch) {
    const b = req.query.branch.toUpperCase();
    filter.branch = b === "ALL" ? "All" : { $in: [b, "All"] };
  }
  if (req.query.role && req.user?.role !== "guide") filter.role = req.query.role;
  const entries = await Guidance.find(filter).sort({ createdAt: 1 });
  res.status(200).json(new ApiResponse(200, entries, "Guidance fetched"));
});

/**
 * GET /api/guidance/for-role/:roleId
 * Mirrors _openRoleDetailContent()'s roadmap assembly in role-guidance.js:
 * merges this role's own roadmap entries with its branch's branch-wide
 * entries (branch === role.branch or branch === "All").
 */
export const getGuidanceForRole = asyncHandler(async (req, res) => {
  const role = await findCareerRoleById(req.params.roleId);
  if (!role) throw ApiError.notFound("Role not found");
  if (req.user?.role === "guide") requireGuideRole(req.user.doc, role);

  const [roleRoadmap, branchRoadmap] = await Promise.all([
    Guidance.find({ role: role._id }).sort({ createdAt: 1 }),
    Guidance.find({ role: null, branch: req.user?.role === "guide" ? "All" : { $in: [role.branch, "All"] } }).sort({ createdAt: 1 }),
  ]);

  res.status(200).json(new ApiResponse(200, { roleRoadmap, branchRoadmap }, "Roadmap fetched"));
});

/**
 * POST /api/guidance — guides create role-linked plans for assigned roles.
 */
export const createGuidance = asyncHandler(async (req, res) => {
  const { title, points, overview = "", resources = [], durationWeeks = 4 } = req.body;
  let branch = req.body.branch;
  const roleId = req.body.role || null;

  if (req.user.role === "guide") {
    if (!roleId) throw ApiError.forbidden("Guidance plans created by guides must be linked to an assigned role");
  }

  let role = null;
  if (roleId) {
    role = await findCareerRoleById(roleId);
    if (!role) throw ApiError.notFound("Role not found");
    if (req.user.role === "guide") {
      requireGuideRole(req.user.doc, role);
      branch = role.branch;
    } else if (role.branch !== branch) {
      throw ApiError.badRequest("Role-specific guidance must match the entry's branch");
    }
  }

  const entry = await Guidance.create({
    title,
    branch,
    points,
    overview,
    resources,
    durationWeeks,
    role: roleId,
    createdBy: contributorSnapshot(req.user),
  });
  res.status(201).json(new ApiResponse(201, entry, "Guidance entry created"));
});

export const updateGuidance = asyncHandler(async (req, res) => {
  const entry = await Guidance.findById(req.params.id);
  if (!entry) throw ApiError.notFound("Guidance entry not found");

  let assignedRole = null;
  if (req.user.role === "guide") {
    const targetRoleId = req.body.role === undefined ? entry.role : req.body.role;
    if (!targetRoleId) throw ApiError.forbidden("Guides can only edit role-linked guidance plans");
    assignedRole = await findCareerRoleById(targetRoleId);
    if (!assignedRole) throw ApiError.notFound("Role not found");
    requireGuideRole(req.user.doc, assignedRole);
    delete req.body.branch;
  }

  const fields = ["title", "branch", "points", "overview", "resources", "durationWeeks", "role"];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) entry[f] = req.body[f];
  });

  if (req.user.role === "guide") {
    entry.role = assignedRole._id;
    entry.branch = assignedRole.branch;
  } else if (entry.role) {
    const role = await findCareerRoleById(entry.role);
    if (!role) throw ApiError.notFound("Role not found");
    if (role.branch !== entry.branch) {
      throw ApiError.badRequest("Role-specific guidance must match the entry's branch");
    }
  }

  recordContentEdit(entry, req.user);
  await entry.save();
  res.status(200).json(new ApiResponse(200, entry, "Guidance entry updated"));
});

export const deleteGuidance = asyncHandler(async (req, res) => {
  if (req.user.role === "guide") {
    throw ApiError.forbidden("Guides cannot delete guidance plans");
  }
  const entry = await Guidance.findById(req.params.id);
  if (!entry) throw ApiError.notFound("Guidance entry not found");

  await entry.deleteOne();
  res.status(200).json(new ApiResponse(200, null, "Guidance entry deleted"));
});

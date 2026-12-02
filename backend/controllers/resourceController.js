import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import * as resourceService from "../services/resourceService.js";
import { contributorSnapshot, recordContentEdit } from "../utils/contentAuthorization.js";
import { getGuideRoleQuery } from "../utils/guideScope.js";
import { getGuideCatalogRoleModel } from "../repositories/catalogRepository.js";

async function getGuideRoleIds(user) {
  return (await getGuideCatalogRoleModel(user.doc).find(getGuideRoleQuery(user.doc)).distinct("_id")).map(String);
}

// GET /api/resources   (public)  ?q&technology&branch&difficulty&page&limit
export const searchResources = asyncHandler(async (req, res) => {
  const { q, ...filters } = req.query;
  if (req.user?.role === "guide") {
    const assignedRoleIds = await getGuideRoleIds(req.user);
    if (filters.role && !assignedRoleIds.includes(String(filters.role))) {
      throw ApiError.forbidden("This role is not assigned to your guide account");
    }
    filters.roleIds = assignedRoleIds;
    delete filters.branch;
    delete filters.domain;
  }
  const { items, meta } = await resourceService.searchResources({ query: q, ...filters });
  res.status(200).json(new ApiResponse(200, items, "Resources fetched", meta));
});

// GET /api/resources/:id   (public)
export const getResource = asyncHandler(async (req, res) => {
  const resource = await resourceService.getResourceById(req.params.id);
  if (req.user?.role === "guide") {
    const assignedRoleIds = await getGuideRoleIds(req.user);
    if (!resource.roleIds?.some((id) => assignedRoleIds.includes(String(id)))) {
      throw ApiError.forbidden("You can only view resources linked to your assigned roles");
    }
  }
  res.status(200).json(new ApiResponse(200, resource, "Resource fetched"));
});

// PATCH /api/resources/:id/view   (public — analytics counter)
export const incrementViews = asyncHandler(async (req, res) => {
  const resource = await resourceService.incrementViews(req.params.id);
  res.status(200).json(new ApiResponse(200, { id: resource.id, views: resource.views }, "View recorded"));
});

// POST /api/resources/recommend   (student)
export const recommendResources = asyncHandler(async (req, res) => {
  const resources = await resourceService.getRecommendedResources(req.body);
  res.status(200).json(new ApiResponse(200, resources, "Recommendations fetched"));
});

// POST /api/resources   (admin)
export const createResource = asyncHandler(async (req, res) => {
  let roleIds;
  if (req.user?.role === "guide") {
    const assignedRoleIds = await getGuideRoleIds(req.user);
    roleIds = [...new Set((req.body.roleIds || []).map(String))];
    if (!roleIds.length || roleIds.some((id) => !assignedRoleIds.includes(id))) {
      throw ApiError.forbidden("Link the resource to one of your assigned roles");
    }
  }

  // 1.10 — Whitelist fields: only accept validated fields, never spread raw req.body
  const { title, description, type, url, provider, tags, technology, difficulty, educationStages, skills } = req.body;
  const resource = await resourceService.createResource({
    title, description, type, url, provider, tags, technology,
    ...(roleIds ? { roleIds } : {}),
    difficulty, educationStages, skills,
    createdBy: contributorSnapshot(req.user),
    editHistory: [],
  });
  res.status(201).json(new ApiResponse(201, resource, "Resource added"));
});

// PATCH /api/resources/:id (admin)
export const updateResource = asyncHandler(async (req, res) => {
  if (req.user?.role === "guide") {
    const assignedRoleIds = await getGuideRoleIds(req.user);
    const resource = await resourceService.getResourceById(req.params.id);
    const belongsToRole = resource.roleIds?.some((id) => assignedRoleIds.includes(String(id)));
    if (!belongsToRole) {
      throw ApiError.forbidden("You can only edit resources linked to your assigned roles");
    }

    const guideFields = ["title", "description", "type", "url", "provider", "tags", "technology", "difficulty", "educationStages", "skills"];
    const data = Object.fromEntries(guideFields
      .filter((field) => Object.hasOwn(req.body, field))
      .map((field) => [field, req.body[field]]));
    if (!Object.keys(data).length) throw ApiError.badRequest("No editable resource fields provided");
    recordContentEdit(resource, req.user);
    Object.assign(resource, data);
    await resource.save();
    return res.status(200).json(new ApiResponse(200, resource, "Resource updated"));
  }

  const allowedFields = [
    "title", "description", "type", "url", "provider", "tags", "difficulty", "educationStages",
    "domainIds", "subdomainIds", "roleIds", "skills", "isActive",
  ];
  const data = Object.fromEntries(allowedFields
    .filter((field) => Object.hasOwn(req.body, field))
    .map((field) => [field, req.body[field]]));
  const resource = await resourceService.updateResource(req.params.id, data);
  res.status(200).json(new ApiResponse(200, resource, "Resource updated"));
});

// DELETE /api/resources/:id   (admin)
export const deleteResource = asyncHandler(async (req, res) => {
  const resource = await resourceService.getResourceById(req.params.id);
  if (req.user?.role === "guide") {
    const assignedRoleIds = await getGuideRoleIds(req.user);
    if (!resource.roleIds?.some((id) => assignedRoleIds.includes(String(id)))) {
      throw ApiError.forbidden("You can only delete resources linked to your assigned roles");
    }
  }
  await resourceService.deleteResource(req.params.id);
  res.status(200).json(new ApiResponse(200, null, "Resource deleted"));
});

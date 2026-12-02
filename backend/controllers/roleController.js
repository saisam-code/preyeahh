import Role from "../models/Role.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import { assertGuideOwnsContent, contributorSnapshot, recordContentEdit } from "../utils/contentAuthorization.js";
import escapeRegex from "../utils/escapeRegex.js";
import { resolveCareerDomain } from "../utils/resolveCareerDomain.js";
import { Institution } from "../models/Institution.js";
import mongoose from "mongoose";
import { applyTrustedVerification, sanitizeContributorReality } from "../utils/verificationSecurity.js";
import { getGuideRoleQuery, requireGuideRole } from "../utils/guideScope.js";
import {
  isCatalogResourcesSource,
  findPublishedRoles,
  ResourcesDatabaseUnavailableError,
  getCatalogModel,
  isCatalogResourcesReadActive,
} from "../repositories/catalogRepository.js";

function getDomainModel() {
  return getCatalogModel("CareerDomain");
}

function getSubdomainModel() {
  return getCatalogModel("CareerSubdomain");
}

function plainObject(value) {
  return value?.toObject ? value.toObject() : value || {};
}

async function findPlatformRoleById(id) {
  if (!isCatalogResourcesSource()) return null;
  if ((process.env.CATALOG_SOURCE || "user").toLowerCase() === "dual-read" && !isCatalogResourcesReadActive()) {
    return null;
  }
  return getCatalogModel("CareerRole").findById(id);
}

async function findBranchForDomain(branchName, domainRecord) {
  if (!domainRecord) return null;
  const branch = await getCatalogModel("Branch").findOne({ name: branchName.trim().toUpperCase() });
  if (branch?.domainIds.length && !branch.domainIds.some((id) => String(id) === String(domainRecord._id))) {
    throw ApiError.badRequest("Career domain is not associated with this branch");
  }
  return branch;
}

async function resolveRoleSubdomain(subdomainId, branchName, domainRecord) {
  if (!subdomainId) return null;
  if (!domainRecord) throw ApiError.badRequest("A subdomain requires a recognized career domain");

  const branch = await getCatalogModel("Branch").findOne({ name: branchName.trim().toUpperCase() });
  if (!branch) throw ApiError.badRequest("A subdomain requires a registered branch");

  const subdomain = await getSubdomainModel().findOne({
    _id: subdomainId,
    domainId: domainRecord._id,
    branchId: branch._id,
  });
  if (!subdomain) {
    throw ApiError.badRequest("Subdomain must belong to the selected career domain and branch");
  }
  return subdomain;
}

/**
 * GET /api/roles?branch=CSE&type=core&search=engineer&page=1&limit=20
 * Public — mirrors roles.html's renderRoles(): branch filter, type tabs
 * (all/core/non-core), and substring search across title + description.
 */
export const getRoles = asyncHandler(async (req, res) => {
  const { branch, type, search, domainId, subdomainId } = req.query;
  const page = req.query.page || 1;
  const limit = req.query.limit || 20;

  if (isCatalogResourcesSource() && req.user?.role !== "guide") {
    const filter = {};
    if (domainId) filter.domainId = domainId;
    if (subdomainId) filter.subdomainId = subdomainId;
    if (branch) filter.branchTags = branch.toUpperCase();
    if (type) filter.type = type;
    if (search) filter.$text = { $search: search.trim().slice(0, 100) };
    try {
      const result = await findPublishedRoles(filter, { page, limit });
      return res.status(200).json(
        new ApiResponse(200, result.data, "Roles fetched", {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: Math.max(Math.ceil(result.total / result.limit), 1),
        })
      );
    } catch (error) {
      if (error instanceof ResourcesDatabaseUnavailableError) {
        if ((process.env.CATALOG_SOURCE || "user").toLowerCase() === "dual-read") {
          // Continue to the existing User DB role read below.
        } else {
        throw ApiError.serviceUnavailable(error.message);
        }
      }
      throw error;
    }
  }

  const filter = {};
  filter.institution = null;
  if (req.user?.role === "guide") {
    Object.assign(filter, getGuideRoleQuery(req.user.doc));
  } else if (domainId) {
    filter.domainId = domainId;
  }
  if (branch && req.user?.role !== "guide") filter.branch = branch.toUpperCase();
  if (type) filter.type = type;
  if (subdomainId) filter.subdomainId = subdomainId;
  if (search) {
    const re = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ title: re }, { description: re }];
  }

  const [roles, total] = await Promise.all([
    Role.find(filter).sort({ createdAt: 1 }).skip((page - 1) * limit).limit(limit),
    Role.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, roles, "Roles fetched", {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    })
  );
});

export const getManagedRoles = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role === "institution") {
    filter.institution = req.user.id;
  } else if (req.query.institutionId === "platform") {
    filter.institution = null;
  } else if (req.query.institutionId) {
    if (!mongoose.isValidObjectId(req.query.institutionId)) {
      throw ApiError.badRequest("Institution id must be valid");
    }
    filter.institution = req.query.institutionId;
  }
  if (req.query.branch) filter.branch = req.query.branch.toUpperCase();

  let roles;
  const resourceRoleReadsActive = isCatalogResourcesSource() &&
    ((process.env.CATALOG_SOURCE || "user").toLowerCase() !== "dual-read" || isCatalogResourcesReadActive());
  if (resourceRoleReadsActive && filter.institution == null) {
    const CareerRole = getCatalogModel("CareerRole");
    const platformFilter = { isArchived: { $ne: true } };
    if (req.query.branch) platformFilter.branchTags = req.query.branch.toUpperCase();
    const platformRoles = await CareerRole.find(platformFilter).sort({ domain: 1, title: 1 }).limit(100);
    const tenantRoles = req.query.institutionId === "platform" ? [] : await Role.find({ ...filter, institution: { $ne: null } })
      .sort({ domain: 1, title: 1 }).limit(100);
    roles = [...platformRoles, ...tenantRoles].slice(0, 100);
  } else {
    roles = await Role.find(filter).sort({ domain: 1, title: 1 }).limit(100);
  }
  res.status(200).json(new ApiResponse(200, roles, "Roles fetched"));
});

/**
 * GET /api/roles/:id — public, powers the role detail modal.
 */
export const getRoleById = asyncHandler(async (req, res) => {
  const role = req.user?.role === "guide"
    ? await Role.findById(req.params.id)
    : (await findPlatformRoleById(req.params.id)) || await Role.findById(req.params.id);
  if (!role) throw ApiError.notFound("Role not found");
  if (req.user?.role === "guide") requireGuideRole(req.user.doc, role);
  res.status(200).json(new ApiResponse(200, role, "Role fetched"));
});

/**
 * POST /api/roles — catalog roles are created by admins and institutions.
 */
export const createRole = asyncHandler(async (req, res) => {
  if (req.user.role === "guide") {
    throw ApiError.forbidden("Guides can edit assigned roles but cannot create role catalog entries");
  }
  const { title, type, description, guidance, reality, experiments, verification, domain, domainId } = req.body;
  let branch = req.body.branch;
  let institution = null;

  if (req.user.role === "institution") {
    institution = req.user.id;
  } else if (req.body.institutionId) {
    institution = req.body.institutionId;
    if (!(await Institution.exists({ _id: institution }))) {
      throw ApiError.notFound("Institution not found");
    }
  }

  const requestedDomain = domain || "Technology & Engineering";
  const domainRecord = await resolveCareerDomain(getDomainModel(), { domainId, domain: requestedDomain });
  await findBranchForDomain(branch, domainRecord);
  const subdomainRecord = await resolveRoleSubdomain(req.body.subdomainId, branch, domainRecord);
  const roleReality = req.user.role === "admin"
    ? {
        ...(reality || {}),
        ...(reality?.verification
          ? { verification: applyTrustedVerification(reality.verification, req.user.id) }
          : {}),
      }
    : sanitizeContributorReality(reality);
  const rolePayload = {
    title,
    branch,
    domain: domainRecord?.name || requestedDomain,
    domainId: domainRecord?._id || null,
    subdomainId: subdomainRecord?._id || null,
    type,
    description,
    guidance: guidance || {},
    reality: roleReality,
    experiments: Array.isArray(experiments) ? experiments : [],
    verification: req.user.role === "admin" && verification
      ? applyTrustedVerification(verification, req.user.id)
      : { status: "UNVERIFIED" },
    createdBy: contributorSnapshot(req.user),
  };
  const role = institution
    ? await Role.create({ ...rolePayload, institution })
    : await getCatalogModel("CareerRole").create({
        ...rolePayload,
        slug: String(title).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
        branchTags: branch ? [branch.trim().toUpperCase()] : [],
        isPublished: true,
      });

  res.status(201).json(new ApiResponse(201, role, "Role created"));
});

/**
 * PUT /api/roles/:id — guides may edit content only on explicitly assigned roles.
 */
export const updateRole = asyncHandler(async (req, res) => {
  const resourceRole = req.user.role === "admin" ? await findPlatformRoleById(req.params.id) : null;
  const role = resourceRole || await Role.findById(req.params.id);
  if (!role) throw ApiError.notFound("Role not found");

  if (req.user.role === "guide") {
    requireGuideRole(req.user.doc, role);
    delete req.body.title;
    delete req.body.branch;
    delete req.body.domain;
    delete req.body.domainId;
    delete req.body.subdomainId;
  }
  if (req.user.role === "institution" && String(role.institution || "") !== req.user.id) {
    throw ApiError.forbidden("You can only edit roles owned by your institution");
  }

  const editableFields = ["title", "branch", "type", "description"];
  editableFields.forEach((field) => {
    if (req.body[field] !== undefined) role[field] = req.body[field];
  });
  if (resourceRole && req.body.branch !== undefined) {
    role.branchTags = req.body.branch ? [req.body.branch.trim().toUpperCase()] : [];
  }

  if (req.body.domain !== undefined || req.body.domainId !== undefined) {
    const domainRecord = await resolveCareerDomain(getDomainModel(), req.body);
    if (domainRecord) {
      role.domain = domainRecord.name;
      role.domainId = domainRecord._id;
    } else if (req.body.domain !== undefined) {
      role.domain = req.body.domain;
      role.domainId = null;
    } else {
      role.domainId = null;
    }
  }

  const taxonomyChanged = ["branch", "domain", "domainId", "subdomainId"].some(
    (field) => req.body[field] !== undefined
  );
  if (taxonomyChanged) {
    const domainRecord = role.domainId ? await getDomainModel().findById(role.domainId) : null;
    await findBranchForDomain(role.branch, domainRecord);

    if (req.body.subdomainId !== undefined) {
      const subdomainRecord = await resolveRoleSubdomain(req.body.subdomainId, role.branch, domainRecord);
      role.subdomainId = subdomainRecord?._id || null;
    } else if (role.subdomainId) {
      const existingSubdomain = await getSubdomainModel().findOne({
        _id: role.subdomainId,
        domainId: domainRecord?._id,
      });
      if (!existingSubdomain || !(await getCatalogModel("Branch").exists({ _id: existingSubdomain.branchId, name: role.branch }))) {
        role.subdomainId = null;
      }
    }
  }

  if (resourceRole && req.body.institutionId) {
    throw ApiError.badRequest("Platform catalog roles cannot be moved into an institution; create an institution-owned role instead");
  }
  if (!resourceRole && req.user.role === "admin" && req.body.institutionId !== undefined) {
    if (req.body.institutionId && !(await Institution.exists({ _id: req.body.institutionId }))) {
      throw ApiError.notFound("Institution not found");
    }
    role.institution = req.body.institutionId || null;
  }

  if (req.body.guidance) {
    role.guidance = { ...plainObject(role.guidance), ...req.body.guidance };
  }
  if (req.body.reality) {
    if (req.user.role === "admin") {
      const realityUpdate = { ...req.body.reality };
      if (realityUpdate.verification) {
        realityUpdate.verification = applyTrustedVerification(
          realityUpdate.verification,
          req.user.id,
          plainObject(role.reality).verification
        );
      }
      role.reality = { ...plainObject(role.reality), ...realityUpdate };
    } else {
      role.reality = {
        ...plainObject(role.reality),
        ...sanitizeContributorReality(req.body.reality),
      };
    }
  }
  if (Array.isArray(req.body.experiments)) {
    role.experiments = req.body.experiments;
  }
  if (req.body.verification && req.user.role === "admin") {
    role.verification = applyTrustedVerification(req.body.verification, req.user.id, role.verification);
  }

  recordContentEdit(role, req.user);
  await role.save();
  res.status(200).json(new ApiResponse(200, role, "Role updated"));
});

/**
 * DELETE /api/roles/:id — admin only. Guide panel has no delete button
 * in the original app (guide.html only exposes gOpenRoleModal for edit).
 * Uses findByIdAndDelete so Role's pre("findOneAndDelete") cascade hook
 * fires, deleting any Guidance entries linked to this role.
 */
export const deleteRole = asyncHandler(async (req, res) => {
  const resourceRole = req.user.role === "admin" ? await findPlatformRoleById(req.params.id) : null;
  const role = resourceRole || await Role.findById(req.params.id);
  if (!role) throw ApiError.notFound("Role not found");

  if (req.user.role === "guide") throw ApiError.forbidden("Guides cannot delete role catalog entries");
  if (req.user.role === "institution" && String(role.institution || "") !== req.user.id) {
    throw ApiError.forbidden("You can only delete roles owned by your institution");
  }
  if (req.user.role !== "guide") assertGuideOwnsContent(role, req.user);

  if (resourceRole) {
    await getCatalogModel("CareerRole").findByIdAndDelete(role._id);
  } else {
    await Role.findByIdAndDelete(role._id);
  }
  res.status(200).json(new ApiResponse(200, null, "Role deleted"));
});

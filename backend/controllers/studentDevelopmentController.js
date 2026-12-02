import { StudentProject } from "../models/StudentDevelopment.js";
import { Institution, InstitutionMembership } from "../models/Institution.js";
import ApiResponse from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import escapeRegex from "../utils/escapeRegex.js";
import mongoose from "mongoose";
import { getCatalogModel } from "../repositories/catalogRepository.js";

/**
 * PROJECTS & PORTFOLIO
 */
export const getStudentProjects = asyncHandler(async (req, res) => {
  const projects = await StudentProject.find({ student: req.user.id }).sort({ completedAt: -1 });
  res.status(200).json(new ApiResponse(200, projects, "Student projects fetched"));
});

export const addStudentProject = asyncHandler(async (req, res) => {
  const { title, description, careerRelevance, skillsUsed, projectType, liveUrl, repoUrl, isPublicOnPortfolio } = req.body;
  if (!title) throw ApiError.badRequest("Project title is required");

  const project = await StudentProject.create({
    student: req.user.id,
    title: title.trim(),
    description,
    careerRelevance,
    skillsUsed: Array.isArray(skillsUsed) ? skillsUsed : [],
    projectType: projectType || "Personal",
    liveUrl,
    repoUrl,
    isPublicOnPortfolio: isPublicOnPortfolio === true,
  });

  res.status(201).json(new ApiResponse(201, project, "Project added to portfolio"));
});

export const getPublicPortfolio = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const projects = await StudentProject.find({ student: studentId, isPublicOnPortfolio: true }).sort({ completedAt: -1 });
  res.status(200).json(new ApiResponse(200, projects, "Public portfolio fetched"));
});

/**
 * OPPORTUNITIES (Scholarships, Competitions, Internships)
 */
export const listOpportunities = asyncHandler(async (req, res) => {
  const Opportunity = getCatalogModel("Opportunity");
  const { category, search, stage } = req.query;
  const filter = { isActive: true };

  if (category && category !== "all") filter.category = category;
  if (stage && stage !== "all") filter.educationLevels = stage;
  if (search) {
    const re = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ title: re }, { description: re }, { eligibility: re }];
  }

  const list = await Opportunity.find(filter).sort({ deadline: 1, createdAt: -1 }).lean();
  res.status(200).json(new ApiResponse(200, list, "Opportunities fetched"));
});

export const createOpportunity = asyncHandler(async (req, res) => {
  const Opportunity = getCatalogModel("Opportunity");
  const { title, category, description, eligibility, educationLevels, deadline, officialUrl, url, location } = req.body;
  if (!title || !category || !description) {
    throw ApiError.badRequest("Title, category and description are required");
  }

  const opp = await Opportunity.create({
    kind: "OPPORTUNITY",
    title: title.trim(),
    slug: title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    dedupeKey: `${title.trim().toLowerCase()}|${category.trim().toLowerCase()}|${String(officialUrl || url || "").trim().toLowerCase()}`,
    category,
    description: description.trim(),
    eligibility: eligibility || "",
    educationLevels: Array.isArray(educationLevels) ? educationLevels : ["Undergraduate"],
    deadline: deadline ? new Date(deadline) : null,
    applyUrl: officialUrl || url || "",
    geography: location || "All India",
    isActive: true,
  });

  res.status(201).json(new ApiResponse(201, opp, "Opportunity created successfully"));
});

export const updateOpportunity = asyncHandler(async (req, res) => {
  const Opportunity = getCatalogModel("Opportunity");
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    throw ApiError.badRequest("Invalid opportunity id");
  }

  const opp = await Opportunity.findById(req.params.id);
  if (!opp) throw ApiError.notFound("Opportunity not found");

  const editableFields = [
    "title",
    "category",
    "description",
    "eligibility",
    "educationLevels",
    "deadline",
    "applyUrl",
    "geography",
    "domainIds",
    "subdomainIds",
    "roleIds",
    "cost",
    "isActive",
  ];
  for (const field of editableFields) {
    if (req.body[field] !== undefined) opp[field] = req.body[field];
  }
  if (req.body.applyUrl === undefined && (req.body.officialUrl !== undefined || req.body.url !== undefined)) {
    opp.applyUrl = req.body.officialUrl || req.body.url;
  }
  if (req.user.role === "admin" && req.body.verification?.status !== undefined) {
    const status = req.body.verification.status;
    if (!["UNVERIFIED", "PENDING_REVIEW", "VERIFIED", "NEEDS_UPDATE", "REJECTED", "EXPIRED"].includes(status)) {
      throw ApiError.badRequest("Invalid opportunity verification status");
    }
    opp.verificationStatus = status;
    opp.reviewer = status === "VERIFIED" ? req.user.id : null;
    opp.checkedAt = status === "VERIFIED" ? new Date() : null;
  }

  await opp.save();
  res.status(200).json(new ApiResponse(200, opp, "Opportunity updated successfully"));
});

export const deleteOpportunity = asyncHandler(async (req, res) => {
  const Opportunity = getCatalogModel("Opportunity");
  const opp = await Opportunity.findByIdAndDelete(req.params.id);
  if (!opp) throw ApiError.notFound("Opportunity not found");
  res.status(200).json(new ApiResponse(200, null, "Opportunity deleted successfully"));
});

/**
 * INSTITUTION ECOSYSTEM
 */
export const listInstitutions = asyncHandler(async (req, res) => {
  const list = await Institution.find({ isActive: true }).select("name code category location").lean();
  res.status(200).json(new ApiResponse(200, list, "Active institutions list"));
});

export const getStudentInstitutionStatus = asyncHandler(async (req, res) => {
  const membership = await InstitutionMembership.findOne({ student: req.user.id, status: "ACTIVE" })
    .populate("institution", "name code category location website")
    .lean();

  res.status(200).json(new ApiResponse(200, membership, "Institution status"));
});

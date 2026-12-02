import mongoose from "mongoose";
import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getCatalogModel } from "../repositories/catalogRepository.js";

const limitFor = (value) => Math.min(Math.max(Number.parseInt(value, 10) || 20, 1), 50);

const paginate = (page, limit, total) => ({
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
});

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const categoryValue = (value) => typeof value === "string" ? value.trim().slice(0, 120) : "";

export const getExploreDomains = asyncHandler(async (req, res) => {
  const CareerDomain = getCatalogModel("CareerDomain");
  const Role = getCatalogModel("CareerRole");
  const domains = await CareerDomain.find().sort({ displayOrder: 1, name: 1 }).lean();
  const counts = await Role.aggregate([
    { $match: { domainId: { $ne: null }, isPublished: true, isArchived: { $ne: true } } },
    { $group: { _id: "$domainId", count: { $sum: 1 } } },
  ]);
  const countById = new Map(counts.map((item) => [String(item._id), item.count]));
  res.set("Cache-Control", "public, max-age=30");
  res.status(200).json(new ApiResponse(200, domains.map((domain) => ({
    ...domain,
    roleCount: countById.get(String(domain._id)) || 0,
  })), "Explore domains fetched"));
});

export const getExploreDomain = asyncHandler(async (req, res) => {
  const CareerDomain = getCatalogModel("CareerDomain");
  const CareerSubdomain = getCatalogModel("CareerSubdomain");
  const Role = getCatalogModel("CareerRole");
  const domain = await CareerDomain.findOne({ slug: req.params.slug }).lean();
  if (!domain) return res.status(404).json(new ApiResponse(404, null, "Domain not found"));
  const subdomains = await CareerSubdomain.find({ domainId: domain._id, isArchived: { $ne: true } }).sort({ displayOrder: 1, name: 1 }).lean();
  const subdomainIds = subdomains.map((item) => item._id);
  const counts = await Role.aggregate([
    { $match: { subdomainId: { $in: subdomainIds }, isPublished: true, isArchived: { $ne: true } } },
    { $group: { _id: "$subdomainId", count: { $sum: 1 } } },
  ]);
  const countById = new Map(counts.map((item) => [String(item._id), item.count]));
  res.set("Cache-Control", "public, max-age=30");
  res.status(200).json(new ApiResponse(200, {
    domain,
    subdomains: subdomains.map((subdomain) => ({
      ...subdomain,
      roleCount: countById.get(String(subdomain._id)) || 0,
    })),
  }, "Explore domain fetched"));
});

const buildObjectIdFilter = (query) => {
  const filter = {};
  for (const [source, target] of [["domain", "domainId"], ["subdomain", "subdomainId"], ["role", "roleId"]]) {
    if (query[source] && mongoose.isValidObjectId(query[source])) filter[target] = new mongoose.Types.ObjectId(query[source]);
  }
  return filter;
};

export const buildExploreRoleFilter = (query) => {
  const filter = buildObjectIdFilter(query);
  delete filter.roleId;
  if (mongoose.isValidObjectId(query.role)) {
    filter._id = new mongoose.Types.ObjectId(query.role);
  }
  const category = categoryValue(query.category);
  if (category) filter.category = category;
  return filter;
};

export const getExploreRoles = asyncHandler(async (req, res) => {
  const Role = getCatalogModel("CareerRole");
  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = limitFor(req.query.limit);
  const filter = buildExploreRoleFilter(req.query);
  if (req.query.q) filter.title = { $regex: escapeRegex(req.query.q.trim().slice(0, 100)), $options: "i" };
  if (req.query.stage) filter.educationStages = req.query.stage;
  filter.isPublished = true;
  filter.isArchived = { $ne: true };
  const [rows, total] = await Promise.all([
    Role.find(filter)
      .select("title slug description category educationStages verification reality subdomainId domainId")
      .populate("subdomainId", "name slug")
      .populate("domainId", "name slug")
      .sort({ title: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Role.countDocuments(filter),
  ]);
  res.set("Cache-Control", "public, max-age=30");
  res.status(200).json(new ApiResponse(200, { data: rows, pagination: paginate(page, limit, total) }, "Explore roles fetched"));
});

export const getExploreResources = asyncHandler(async (req, res) => {
  const Resource = getCatalogModel("Resource");
  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = limitFor(req.query.limit);
  const filter = { isActive: true };
  filter.isPublished = true;
  filter.isArchived = { $ne: true };
  if (mongoose.isValidObjectId(req.query.domain)) filter.domainIds = new mongoose.Types.ObjectId(req.query.domain);
  if (mongoose.isValidObjectId(req.query.subdomain)) filter.subdomainIds = new mongoose.Types.ObjectId(req.query.subdomain);
  if (mongoose.isValidObjectId(req.query.role)) filter.roleIds = new mongoose.Types.ObjectId(req.query.role);
  if (req.query.difficulty) filter.difficulty = req.query.difficulty;
  if (req.query.q) filter.$text = { $search: req.query.q.trim().slice(0, 100) };
  if (req.query.stage) filter.educationStages = req.query.stage;
  const [rows, total] = await Promise.all([
    Resource.find(filter).select("title description type url provider difficulty educationStages").sort(req.query.q ? { score: { $meta: "textScore" } } : { title: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Resource.countDocuments(filter),
  ]);
  res.set("Cache-Control", "public, max-age=30");
  res.status(200).json(new ApiResponse(200, { data: rows, pagination: paginate(page, limit, total) }, "Explore resources fetched"));
});

export const buildExploreOpportunityFilter = (query) => {
  const filter = { isActive: true };
  if (query.kind === "EXAM" || query.kind === "OPPORTUNITY") filter.kind = query.kind;
  if (mongoose.isValidObjectId(query.domain)) filter.domainIds = new mongoose.Types.ObjectId(query.domain);
  if (mongoose.isValidObjectId(query.subdomain)) filter.subdomainIds = new mongoose.Types.ObjectId(query.subdomain);
  if (mongoose.isValidObjectId(query.role)) filter.roleIds = new mongoose.Types.ObjectId(query.role);
  const category = categoryValue(query.category);
  if (category) filter.category = category;
  if (query.q) {
    const search = { $regex: escapeRegex(query.q.trim().slice(0, 100)), $options: "i" };
    filter.$or = [{ title: search }, { category: search }, { organizer: search }, { description: search }];
  }
  if (query.stage) filter.educationLevels = query.stage;
  return filter;
};

export const getExploreOpportunities = asyncHandler(async (req, res) => {
  const Opportunity = getCatalogModel("Opportunity");
  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = limitFor(req.query.limit);
  const filter = buildExploreOpportunityFilter(req.query);
  const [rows, total] = await Promise.all([
    Opportunity.find(filter).select("kind title category organizer mode applyUrl sourceName sourceUrl verificationStatus startDate deadline educationLevels eligibility cost").sort({ deadline: 1, title: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Opportunity.countDocuments(filter),
  ]);
  res.set("Cache-Control", "public, max-age=30");
  res.status(200).json(new ApiResponse(200, { data: rows, pagination: paginate(page, limit, total) }, "Explore opportunities fetched"));
});

export const getExploreGovernmentJobs = asyncHandler(async (req, res) => {
  const GovernmentJob = getCatalogModel("GovernmentJob");
  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = limitFor(req.query.limit);
  const filter = { isActive: true, cmsStatus: "PUBLISHED", "verification.status": "VERIFIED OFFICIAL" };
  if (mongoose.isValidObjectId(req.query.domain)) filter.domainId = new mongoose.Types.ObjectId(req.query.domain);
  if (mongoose.isValidObjectId(req.query.subdomain)) filter.subdomainId = new mongoose.Types.ObjectId(req.query.subdomain);
  if (req.query.q) {
    const search = { $regex: escapeRegex(req.query.q.trim().slice(0, 100)), $options: "i" };
    filter.$or = [{ title: search }, { department: search }, { overview: search }];
  }
  if (req.query.stage) filter.educationStages = req.query.stage;
  const category = categoryValue(req.query.category);
  if (category) filter.category = category;
  const [rows, total] = await Promise.all([
    GovernmentJob.find(filter).select("title slug category subCategory level stateName department overview educationStages verification").sort({ title: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    GovernmentJob.countDocuments(filter),
  ]);
  res.set("Cache-Control", "public, max-age=30");
  res.status(200).json(new ApiResponse(200, { data: rows, pagination: paginate(page, limit, total) }, "Government jobs fetched"));
});

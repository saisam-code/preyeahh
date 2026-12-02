import mongoose from "mongoose";
import { resourceConnection } from "../config/resourceDb.js";

export class ResourcesDatabaseUnavailableError extends Error {
  constructor(message = "The career catalog is temporarily unavailable.") {
    super(message);
    this.name = "ResourcesDatabaseUnavailableError";
  }
}

function assertResourcesDatabase() {
  if (resourceConnection.readyState !== 1) {
    throw new ResourcesDatabaseUnavailableError();
  }
}

export function isCatalogResourcesSource() {
  return ["resources", "dual-read"].includes(
    (process.env.CATALOG_SOURCE || "user").toLowerCase()
  );
}

export async function findCatalogDomains(filter = {}) {
  assertResourcesDatabase();
  return resourceConnection.model("CareerDomain").find({
    ...filter,
    isArchived: { $ne: true },
  }).sort({ displayOrder: 1, name: 1 }).lean();
}

export async function findCatalogDomainBySlug(slug) {
  assertResourcesDatabase();
  return resourceConnection.model("CareerDomain").findOne({
    slug,
    isArchived: { $ne: true },
  }).lean();
}

export async function findCatalogSubdomains(domainId) {
  assertResourcesDatabase();
  return resourceConnection.model("CareerSubdomain").find({
    domainId,
    isArchived: { $ne: true },
  }).sort({ displayOrder: 1, name: 1 }).lean();
}

export async function findPublishedRoles(filter = {}, options = {}) {
  assertResourcesDatabase();
  const model = resourceConnection.model("CareerRole");
  const page = Number(options.page) || 1;
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 50);
  const [data, total] = await Promise.all([
    model.find({
      ...filter,
      isPublished: true,
      isArchived: { $ne: true },
    }).sort({ title: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    model.countDocuments({
      ...filter,
      isPublished: true,
      isArchived: { $ne: true },
    }),
  ]);
  return { data, total, page, limit };
}

export async function findCatalogResources(filter = {}, options = {}) {
  assertResourcesDatabase();
  const model = resourceConnection.model("Resource");
  const page = Number(options.page) || 1;
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 50);
  const [data, total] = await Promise.all([
    model.find({ ...filter, isPublished: true, isArchived: { $ne: true } })
      .sort({ title: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    model.countDocuments({ ...filter, isPublished: true, isArchived: { $ne: true } }),
  ]);
  return { data, total, page, limit };
}

export async function findCatalogOpportunities(filter = {}, options = {}) {
  assertResourcesDatabase();
  const model = resourceConnection.model("Opportunity");
  const page = Number(options.page) || 1;
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 50);
  const [data, total] = await Promise.all([
    model.find({ ...filter, isActive: true, verificationStatus: "VERIFIED", isArchived: { $ne: true } })
      .sort({ deadline: 1, title: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    model.countDocuments({ ...filter, isActive: true, verificationStatus: "VERIFIED", isArchived: { $ne: true } }),
  ]);
  return { data, total, page, limit };
}

import { GovernmentJob, GovernmentNotification } from "../models/GovernmentCareer.js";
import ExamCertification from "../models/ExamCertification.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  buildCatalogDraftRecord,
  findImportDuplicates,
  getImportableRecords,
  parseCatalogImport,
  resolveCatalogType,
  validateCatalogPayload,
} from "../services/catalogCmsValidation.js";

const MODEL_BY_TYPE = {
  GovernmentJob,
  GovernmentNotification,
  EXAM: ExamCertification,
  CERTIFICATION: ExamCertification,
};

const GOVERNMENT_TYPES = new Set(["GovernmentJob", "GovernmentNotification"]);

function getModel(type) {
  const model = MODEL_BY_TYPE[type];
  if (!model) throw ApiError.badRequest("Unsupported catalog type");
  return model;
}

function currentAdminId(req) {
  if (!req.user?.id) throw ApiError.unauthorized("Admin session required");
  return req.user.id;
}

function toModelPayload(type, rawPayload) {
  const payload = { ...rawPayload };
  const sources = Array.isArray(payload.sources) ? payload.sources : [];
  delete payload.sources;

  if (GOVERNMENT_TYPES.has(type)) {
    payload.cmsSources = sources;
    const officialSource = sources.find((source) => source?.type === "OFFICIAL_GOVERNMENT");
    if (officialSource) {
      payload.verification = {
        ...payload.verification,
        sourceName: officialSource.name,
        sourceUrl: officialSource.url,
        status: "AWAITING VERIFICATION",
        lastVerifiedDate: null,
        verifiedByAdmin: "",
      };
    } else {
      payload.verification = {
        ...payload.verification,
        status: "AWAITING VERIFICATION",
        lastVerifiedDate: null,
        verifiedByAdmin: "",
      };
    }
    payload.isActive = false;
    payload.popularityScore = 0;
  } else {
    payload.sources = sources;
    payload.catalogType = type;
    payload.verification = { status: "UNVERIFIED", checkedAt: null };
  }
  return payload;
}

function getImportInspection(format, content) {
  let records;
  try {
    records = parseCatalogImport(format, content);
  } catch (error) {
    throw ApiError.badRequest(error.message);
  }
  if (records.length > 200) throw ApiError.badRequest("Imports are limited to 200 rows");
  return records;
}

async function inspectImportRecords(records) {
  const duplicateRows = findImportDuplicates(records);
  const results = [];
  for (let index = 0; index < records.length; index += 1) {
    const { type, payload } = records[index];
    const errors = validateCatalogPayload(type, payload);
    let duplicate = duplicateRows[index];
    if (!errors.length) {
      const model = getModel(type);
      const candidate = new model({
        ...toModelPayload(type, payload),
        ...(type === "EXAM" || type === "CERTIFICATION" ? { catalogType: type } : {}),
      });
      try {
        await candidate.validate();
      } catch (error) {
        errors.push(...Object.values(error.errors || {}).map((item) => item.message));
      }
      const exists = await model.exists({
        slug: String(payload.slug).trim().toLowerCase(),
      });
      if (exists) {
        duplicate = true;
        errors.push("slug already exists in the catalog");
      }
    }
    if (duplicate) errors.push("duplicate slug in this import");
    results.push({ row: index + 1, type, title: payload?.title || "", valid: errors.length === 0, duplicate, errors });
  }
  return results;
}

function getInputPayload(type, document) {
  const data = document.toObject ? document.toObject() : { ...document };
  delete data._id;
  delete data.__v;
  delete data.createdAt;
  delete data.updatedAt;
  delete data.cmsStatus;
  delete data.cmsSources;
  delete data.cmsCreatedBy;
  delete data.cmsUpdatedBy;
  delete data.cmsSubmittedAt;
  delete data.cmsReviewedBy;
  delete data.cmsReviewedAt;
  delete data.cmsReviewNotes;
  delete data.isActive;
  delete data.popularityScore;
  if (GOVERNMENT_TYPES.has(type)) data.sources = document.cmsSources || data.sources || [];
  if (type === "EXAM" || type === "CERTIFICATION") {
    data.type = undefined;
    data.catalogType = undefined;
  }
  return data;
}

async function validateWithModel(type, payload, { requireSources = false } = {}) {
  const errors = validateCatalogPayload(type, payload, { requireSources });
  if (errors.length) return errors;
  const model = getModel(type);
  const doc = new model({
    ...toModelPayload(type, payload),
    ...(type === "EXAM" || type === "CERTIFICATION" ? { catalogType: type } : {}),
  });
  try {
    await doc.validate();
  } catch (error) {
    errors.push(...Object.values(error.errors || {}).map((item) => item.message));
  }
  return errors;
}

function responseItem(type, document) {
  const data = document.toObject ? document.toObject() : { ...document };
  if (!data.cmsStatus) data.cmsStatus = "DRAFT";
  return { type, data };
}

export const listAdminCatalogItems = asyncHandler(async (req, res) => {
  const type = req.query.type;
  if (type && !resolveCatalogType(type)) throw ApiError.badRequest("Unsupported catalog type");
  const types = type ? [type] : Object.keys(MODEL_BY_TYPE);
  const items = [];
  for (const currentType of types) {
    const model = getModel(currentType);
    const query = {};
    if (currentType === "EXAM" || currentType === "CERTIFICATION") {
      query.catalogType = currentType;
    }
    const documents = await model.find(query).sort({ updatedAt: -1 }).limit(200).lean();
    items.push(...documents.map((document) => responseItem(currentType, document)));
  }
  res.status(200).json(new ApiResponse(200, items, "Catalog CMS records retrieved"));
});

export const createCatalogDraft = asyncHandler(async (req, res) => {
  const { type, payload } = req.body || {};
  if (!resolveCatalogType(type)) throw ApiError.badRequest("Unsupported catalog type");
  const errors = await validateWithModel(type, payload);
  if (errors.length) throw ApiError.badRequest("Catalog draft has validation errors", errors);
  const model = getModel(type);
  const duplicate = await model.exists({
    slug: String(payload.slug).trim().toLowerCase(),
  });
  if (duplicate) throw ApiError.conflict("A catalog entry with this slug already exists");

  const document = await model.create(buildCatalogDraftRecord(type, payload, currentAdminId(req)));
  res.status(201).json(new ApiResponse(201, responseItem(type, document), "Draft created"));
});

export const updateCatalogDraft = asyncHandler(async (req, res) => {
  const type = req.params.type;
  if (!resolveCatalogType(type)) throw ApiError.badRequest("Unsupported catalog type");
  const model = getModel(type);
  const document = await model.findById(req.params.id);
  if (!document) throw ApiError.notFound("Catalog entry not found");
  if (document.cmsStatus && !["DRAFT", "REJECTED"].includes(document.cmsStatus)) {
    throw ApiError.conflict("Only draft or rejected entries can be edited");
  }
  const input = req.body?.payload;
  const errors = await validateWithModel(type, input);
  if (errors.length) throw ApiError.badRequest("Catalog draft has validation errors", errors);

  const duplicate = await model.exists({
    _id: { $ne: document._id },
    slug: String(input.slug).trim().toLowerCase(),
  });
  if (duplicate) throw ApiError.conflict("A catalog entry with this slug already exists");

  const next = toModelPayload(type, input);
  for (const [key, value] of Object.entries(next)) document.set(key, value);
  document.cmsStatus = "DRAFT";
  document.cmsUpdatedBy = currentAdminId(req);
  document.cmsSubmittedAt = null;
  document.cmsReviewedBy = null;
  document.cmsReviewedAt = null;
  document.cmsReviewNotes = "";
  document.isActive = false;
  if (GOVERNMENT_TYPES.has(type)) document.cmsSources = input.sources || [];
  await document.save();
  res.status(200).json(new ApiResponse(200, responseItem(type, document), "Draft updated"));
});

export const submitCatalogForReview = asyncHandler(async (req, res) => {
  const type = req.params.type;
  if (!resolveCatalogType(type)) throw ApiError.badRequest("Unsupported catalog type");
  const model = getModel(type);
  const document = await model.findById(req.params.id);
  if (!document) throw ApiError.notFound("Catalog entry not found");
  if (document.cmsStatus && !["DRAFT", "REJECTED"].includes(document.cmsStatus)) {
    throw ApiError.conflict("Only draft or rejected entries can be submitted");
  }
  const input = getInputPayload(type, document);
  const errors = validateCatalogPayload(type, input, { requireSources: true });
  if (errors.length) throw ApiError.badRequest("Catalog entry needs valid evidence before review", errors);

  document.cmsStatus = "PENDING_REVIEW";
  document.cmsSubmittedAt = new Date();
  document.cmsUpdatedBy = currentAdminId(req);
  document.cmsReviewNotes = "";
  if (GOVERNMENT_TYPES.has(type)) {
    document.cmsSources = input.sources;
    const official = input.sources.find((source) => source.type === "OFFICIAL_GOVERNMENT");
    document.verification = {
      ...document.verification?.toObject?.(),
      sourceName: official.name,
      sourceUrl: official.url,
      status: "AWAITING VERIFICATION",
      lastVerifiedDate: null,
      verifiedByAdmin: "",
    };
  } else {
    document.sources = input.sources;
    document.verification = { status: "PENDING_REVIEW", checkedAt: null };
  }
  await document.save();
  res.status(200).json(new ApiResponse(200, responseItem(type, document), "Entry submitted for independent review"));
});

export const reviewCatalogItem = asyncHandler(async (req, res) => {
  const type = req.params.type;
  const decision = req.body?.decision;
  const notes = String(req.body?.notes || "").trim();
  if (!resolveCatalogType(type)) throw ApiError.badRequest("Unsupported catalog type");
  if (!["approve", "reject"].includes(decision)) throw ApiError.badRequest("decision must be approve or reject");
  if (decision === "reject" && notes.length < 5) throw ApiError.badRequest("Rejection notes must explain the issue");

  const model = getModel(type);
  const document = await model.findById(req.params.id);
  if (!document) throw ApiError.notFound("Catalog entry not found");
  if (document.cmsStatus !== "PENDING_REVIEW") throw ApiError.conflict("Only pending entries can be reviewed");
  const adminId = currentAdminId(req);
  if (String(document.cmsCreatedBy) === adminId) {
    throw ApiError.forbidden("A different admin must review and publish this entry");
  }

  if (decision === "approve") {
    const input = getInputPayload(type, document);
    const errors = await validateWithModel(type, input, { requireSources: true });
    if (errors.length) throw ApiError.badRequest("Catalog entry is not ready to publish", errors);
  }

  const changes = {
    cmsStatus: decision === "approve" ? "PUBLISHED" : "REJECTED",
    cmsReviewedBy: adminId,
    cmsReviewedAt: new Date(),
    cmsReviewNotes: notes,
    isActive: decision === "approve",
  };
  if (decision === "approve" && GOVERNMENT_TYPES.has(type)) {
    const official = document.cmsSources.find((source) => source.type === "OFFICIAL_GOVERNMENT");
    changes["verification.status"] = "VERIFIED OFFICIAL";
    changes["verification.sourceName"] = official.name;
    changes["verification.sourceUrl"] = official.url;
    changes["verification.lastVerifiedDate"] = official.checkedAt;
    changes["verification.verifiedByAdmin"] = adminId;
  } else if (decision === "approve") {
    changes["verification.status"] = "VERIFIED";
    changes["verification.checkedAt"] = document.sources.reduce(
      (latest, source) => new Date(source.checkedAt) > latest ? new Date(source.checkedAt) : latest,
      new Date(0)
    );
  }
  const updated = await model.findOneAndUpdate(
    { _id: document._id, cmsStatus: "PENDING_REVIEW" },
    { $set: changes },
    { new: true, runValidators: true }
  );
  if (!updated) throw ApiError.conflict("This entry was reviewed by another admin");
  res.status(200).json(new ApiResponse(200, responseItem(type, updated), `Entry ${changes.cmsStatus.toLowerCase()}`));
});

export const withdrawCatalogItem = asyncHandler(async (req, res) => {
  const type = req.params.type;
  const notes = String(req.body?.notes || "").trim();
  if (!resolveCatalogType(type)) throw ApiError.badRequest("Unsupported catalog type");
  if (notes.length < 5) throw ApiError.badRequest("Withdrawal notes must explain why the entry is being unpublished");

  const model = getModel(type);
  const document = await model.findById(req.params.id);
  if (!document) throw ApiError.notFound("Catalog entry not found");
  if (document.cmsStatus !== "PUBLISHED") throw ApiError.conflict("Only published entries can be withdrawn");

  document.cmsStatus = "DRAFT";
  document.isActive = false;
  document.cmsUpdatedBy = currentAdminId(req);
  document.cmsReviewNotes = `Withdrawn: ${notes}`;
  if (GOVERNMENT_TYPES.has(type)) {
    document.verification.status = "OUTDATED";
  } else {
    document.verification.status = "NEEDS_UPDATE";
  }
  await document.save();
  res.status(200).json(new ApiResponse(200, responseItem(type, document), "Entry withdrawn from public catalog"));
});

export const dryRunCatalogImport = asyncHandler(async (req, res) => {
  const { format, content } = req.body || {};
  const records = getImportInspection(format, content);
  const results = await inspectImportRecords(records);
  res.status(200).json(new ApiResponse(200, {
    dryRun: true,
    total: results.length,
    validCount: results.filter((result) => result.valid).length,
    invalidCount: results.filter((result) => !result.valid).length,
    records: results,
  }, "Dry-run complete; no records were written"));
});

export const applyCatalogImport = asyncHandler(async (req, res) => {
  const { format, content } = req.body || {};
  const records = getImportInspection(format, content);
  if (!records.length) throw ApiError.badRequest("Import must contain at least one record");
  const results = await inspectImportRecords(records);
  const importableRecords = getImportableRecords(records, results);
  if (!importableRecords.length) throw ApiError.badRequest("No valid, nonduplicate rows are available to import", results);

  const adminId = currentAdminId(req);
  const created = [];
  try {
    for (const { type, payload } of importableRecords) {
      const model = getModel(type);
      const document = await model.create(buildCatalogDraftRecord(type, payload, adminId));
      created.push({ type, document });
    }
  } catch (error) {
    await Promise.all(created.map(({ document }) =>
      document.deleteOne().catch(() => undefined)
    ));
    if (error.code === 11000) throw ApiError.conflict("A duplicate catalog entry appeared while applying the import; nothing was applied");
    throw error;
  }

  res.status(201).json(new ApiResponse(201, {
    applied: true,
    count: created.length,
    skippedCount: records.length - created.length,
    skipped: results.filter((result) => !result.valid),
    records: created.map(({ type, document }) => responseItem(type, document)),
  }, "Valid nonduplicate rows imported as drafts; none were published"));
});

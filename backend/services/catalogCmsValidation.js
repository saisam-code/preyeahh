import { parse as parseCsv } from "./catalogCsv.js";

export const CATALOG_TYPES = Object.freeze([
  "GovernmentJob",
  "GovernmentNotification",
  "EXAM",
  "CERTIFICATION",
]);

const INTERNAL_FIELDS = new Set([
  "_id",
  "__v",
  "cmsStatus",
  "cmsSources",
  "cmsCreatedBy",
  "cmsUpdatedBy",
  "cmsSubmittedAt",
  "cmsReviewedBy",
  "cmsReviewedAt",
  "cmsReviewNotes",
  "isActive",
  "isArchived",
  "reviewer",
  "reviewStatus",
]);

export function resolveCatalogType(value) {
  return CATALOG_TYPES.includes(value) ? value : null;
}

export function validateCatalogPayload(type, payload, { now = new Date(), requireSources = false } = {}) {
  const errors = [];
  if (!resolveCatalogType(type)) return ["type must be GovernmentJob, GovernmentNotification, EXAM, or CERTIFICATION"];
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return ["payload must be a JSON object"];
  }
  for (const key of Object.keys(payload)) {
    if (INTERNAL_FIELDS.has(key)) errors.push(`${key} is managed by the catalog workflow`);
  }

  const title = String(payload.title || "").trim();
  const slug = String(payload.slug || "").trim();
  if (!title) errors.push("title is required");
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) {
    errors.push("slug is required and must contain only letters, numbers, and hyphens");
  }

  if (type === "GovernmentJob") {
    if (!payload.category) errors.push("category is required");
    if (!payload.department) errors.push("department is required");
    if (!payload.overview) errors.push("overview is required");
    if (!payload.eligibility?.minimumEducation) errors.push("eligibility.minimumEducation is required");
    if (!payload.examination?.examName) errors.push("examination.examName is required");
    if (!payload.examination?.conductingBody) errors.push("examination.conductingBody is required");
  } else if (type === "GovernmentNotification") {
    if (!payload.category) errors.push("category is required");
    if (!payload.conductingBody) errors.push("conductingBody is required");
    if (!isHttpUrl(payload.officialWebsiteUrl)) errors.push("officialWebsiteUrl must be an http(s) URL");
    if (!payload.eligibilitySummary) errors.push("eligibilitySummary is required");
    if (!payload.ageLimitSummary) errors.push("ageLimitSummary is required");
  } else {
    if (!payload.category) errors.push("category is required");
    if (!payload.summary) errors.push("summary is required");
  }

  const sources = payload.sources;
  if (requireSources || (sources !== undefined && (!Array.isArray(sources) || sources.length > 0))) {
    if (!Array.isArray(sources) || sources.length === 0) {
      errors.push(type === "EXAM" || type === "CERTIFICATION" ? "sources must include at least one checked source" : "cmsSources must include at least one checked source");
    } else {
      sources.forEach((source, index) => {
        const prefix = `source ${index + 1}`;
        if (!source || typeof source !== "object" || Array.isArray(source)) {
          errors.push(`${prefix} must be an object`);
          return;
        }
        if (!String(source.name || "").trim()) errors.push(`${prefix} name is required`);
        if (!isHttpUrl(source.url)) errors.push(`${prefix} URL must use http(s)`);
        if (!["OFFICIAL_GOVERNMENT", "UNIVERSITY", "PROFESSIONAL_BODY", "OTHER"].includes(source.type)) {
          errors.push(`${prefix} type is invalid`);
        }
        if (!String(source.claim || "").trim()) errors.push(`${prefix} claim is required`);
        const checkedAt = new Date(source.checkedAt);
        if (!source.checkedAt || Number.isNaN(checkedAt.getTime())) errors.push(`${prefix} checkedAt must be a valid date`);
        else if (checkedAt > now) errors.push(`${prefix} checkedAt cannot be in the future`);
      });
      if ((type === "GovernmentJob" || type === "GovernmentNotification") &&
        !sources.some((source) => source?.type === "OFFICIAL_GOVERNMENT")) {
        errors.push("government entries require an OFFICIAL_GOVERNMENT source");
      }
    }
  }

  return errors;
}

export function isHttpUrl(value) {
  try {
    const url = new URL(String(value || ""));
    const host = url.hostname.toLowerCase();
    return ["http:", "https:"].includes(url.protocol) &&
      Boolean(host) &&
      !url.username &&
      !url.password &&
      host !== "localhost" &&
      !host.endsWith(".localhost") &&
      host !== "127.0.0.1" &&
      host !== "::1";
  } catch {
    return false;
  }
}

export function parseCatalogImport(format, content) {
  if (typeof content !== "string" || content.length > 1024 * 1024) {
    throw new Error("Import content must be text no larger than 1 MB");
  }
  if (format === "json") {
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed)) throw new Error("JSON import must be an array of { type, payload } records");
    return parsed.map((item) => ({ type: item?.type, payload: item?.payload }));
  }
  if (format === "csv") {
    return parseCsv(content).map((row, index) => {
      if (!row.type || !row.payload) throw new Error(`CSV row ${index + 2} requires type and payload columns`);
      let payload;
      try {
        payload = JSON.parse(row.payload);
      } catch {
        throw new Error(`CSV row ${index + 2} payload must be valid JSON`);
      }
      return { type: row.type, payload };
    });
  }
  throw new Error("format must be json or csv");
}

export function findImportDuplicates(records) {
  const seen = new Set();
  return records.map(({ type, payload }) => {
    const keyPart = String(payload?.slug || payload?.title || "").trim().toLowerCase();
    const key = `${type}:${keyPart}`;
    if (!keyPart) return false;
    if (seen.has(key)) return true;
    seen.add(key);
    return false;
  });
}

export function getImportableRecords(records, results) {
  return records.filter((record, index) => results[index]?.valid === true);
}

export function buildCatalogDraftRecord(type, payload, adminId) {
  const record = { ...payload };
  const sources = Array.isArray(record.sources) ? record.sources : [];
  delete record.sources;

  if (type === "GovernmentJob" || type === "GovernmentNotification") {
    const officialSource = sources.find((source) => source?.type === "OFFICIAL_GOVERNMENT");
    record.cmsSources = sources;
    record.verification = {
      ...record.verification,
      sourceName: officialSource?.name || "",
      sourceUrl: officialSource?.url || "",
      status: "AWAITING VERIFICATION",
      lastVerifiedDate: null,
      verifiedByAdmin: "",
    };
    record.popularityScore = 0;
  } else {
    record.catalogType = type;
    record.sources = sources;
    record.verification = { status: "UNVERIFIED", checkedAt: null };
  }

  return {
    ...record,
    cmsStatus: "DRAFT",
    cmsCreatedBy: adminId,
    cmsUpdatedBy: adminId,
    cmsSubmittedAt: null,
    cmsReviewedBy: null,
    cmsReviewedAt: null,
    cmsReviewNotes: "",
    isActive: false,
  };
}

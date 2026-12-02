export const CATALOG_COLLECTION_MIGRATIONS = [
  ["careerdomains", "careerdomains", {}],
  ["careersubdomains", "careersubdomains", {}],
  ["branches", "branches", {}],
  ["roles", "careerroles", { institution: null }],
  ["resources", "resources", {}],
  ["sourceinventories", "sourceinventories", {}],
  ["governmentjobs", "governmentjobs", {}],
  ["governmentnotifications", "governmentnotifications", {}],
  ["examcertifications", "examcertifications", {}],
  ["opportunities", "opportunities", { institution: null }],
];

export function transformCatalogDocument(sourceName, row, branchNames = new Map()) {
  if (sourceName === "roles") {
    const branchTags = Array.isArray(row.branchIds)
      ? row.branchIds.map((branchId) => branchNames.get(String(branchId))).filter(Boolean)
      : [];
    if (!branchTags.length && row.branch) branchTags.push(row.branch);

    const transformed = {
      ...row,
      branchTags,
      isPublished: row.isPublished !== false,
      isArchived: row.isArchived === true,
    };
    delete transformed.institution;
    return transformed;
  }

  if (sourceName === "resources") {
    return {
      ...row,
      isPublished: row.isPublished !== false && row.isActive !== false,
      isArchived: row.isArchived === true,
    };
  }

  return row;
}

function normalizeValue(value) {
  if (value instanceof Date) return { $date: value.toISOString() };
  if (value && typeof value.toHexString === "function") {
    return { $objectId: value.toHexString() };
  }
  if (Buffer.isBuffer(value)) return { $binary: value.toString("base64") };
  if (Array.isArray(value)) return value.map(normalizeValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, normalizeValue(value[key])])
    );
  }
  return value;
}

export function catalogDocumentsMatch(left, right) {
  return JSON.stringify(normalizeValue(left)) === JSON.stringify(normalizeValue(right));
}

export function catalogIndexOptions(index) {
  return Object.fromEntries(
    Object.entries(index).filter(([key]) => !["key", "ns", "v", "background"].includes(key))
  );
}

export function catalogIndexesMatch(left, right) {
  const definition = (index) => Object.fromEntries(
    Object.entries(index).filter(([key]) => !["ns", "v", "background"].includes(key))
  );
  return catalogDocumentsMatch(definition(left), definition(right));
}

import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCatalogDraftRecord,
  findImportDuplicates,
  getImportableRecords,
  parseCatalogImport,
  validateCatalogPayload,
} from "../services/catalogCmsValidation.js";

const source = {
  name: "Official organization",
  url: "https://example.org/rules",
  type: "OFFICIAL_GOVERNMENT",
  claim: "Confirms this entry's current eligibility information.",
  checkedAt: "2026-11-30T00:00:00.000Z",
};

const job = {
  title: "Test role",
  slug: "test-role",
  category: "Other Government Careers",
  department: "Example department",
  overview: "A sourced role overview.",
  eligibility: { minimumEducation: "Any Graduate" },
  examination: { examName: "Example exam", conductingBody: "Other Official Body" },
  sources: [source],
};

test("government entries require checked official-source evidence before review", () => {
  assert.deepEqual(validateCatalogPayload("GovernmentJob", job, {
    requireSources: true,
    now: new Date("2026-12-01T00:00:00Z"),
  }), []);
  const errors = validateCatalogPayload("GovernmentJob", {
    ...job,
    sources: [{ ...source, type: "OTHER", url: "https://localhost/rules" }],
  }, { requireSources: true });
  assert.ok(errors.some((error) => error.includes("OFFICIAL_GOVERNMENT")));
  assert.ok(errors.some((error) => error.includes("http(s)")));
});

test("catalog validation rejects unsafe URLs, future evidence dates, and workflow fields", () => {
  const errors = validateCatalogPayload("GovernmentJob", {
    ...job,
    cmsStatus: "PUBLISHED",
    sources: [{ ...source, url: "javascript:alert(1)", checkedAt: "2030-01-01" }],
  }, { requireSources: true, now: new Date("2026-12-01T00:00:00Z") });
  assert.ok(errors.some((error) => error.includes("managed by the catalog workflow")));
  assert.ok(errors.some((error) => error.includes("http(s)")));
  assert.ok(errors.some((error) => error.includes("future")));
});

test("exam and certification entries need a summary and sourced evidence to publish", () => {
  const certification = {
    title: "Example credential",
    slug: "example-credential",
    category: "Professional certification",
    summary: "A concise, source-backed description.",
    sources: [{ ...source, type: "PROFESSIONAL_BODY" }],
  };
  assert.deepEqual(validateCatalogPayload("CERTIFICATION", certification, {
    requireSources: true,
    now: new Date("2026-12-01T00:00:00Z"),
  }), []);
  assert.ok(validateCatalogPayload("EXAM", { ...certification, summary: "" })
    .some((error) => error === "summary is required"));
});

test("JSON and CSV dry-run formats parse records, and import duplicates are flagged", () => {
  const json = JSON.stringify([{ type: "EXAM", payload: { title: "A", slug: "same" } }]);
  assert.equal(parseCatalogImport("json", json)[0].type, "EXAM");
  const csv = 'type,payload\r\nEXAM,"{""title"":""A"",""slug"":""same""}"\r\n';
  assert.deepEqual(parseCatalogImport("csv", csv)[0].payload, { title: "A", slug: "same" });
  const duplicates = findImportDuplicates([
    { type: "EXAM", payload: { slug: "same" } },
    { type: "EXAM", payload: { slug: "SAME" } },
    { type: "CERTIFICATION", payload: { slug: "same" } },
  ]);
  assert.deepEqual(duplicates, [false, true, false]);
});

test("imported government and general catalog rows are always inactive drafts", () => {
  const exam = buildCatalogDraftRecord("EXAM", {
    title: "Example test",
    slug: "example-test",
    category: "Unspecified",
    summary: "Source-backed summary.",
    sources: [{ ...source, type: "PROFESSIONAL_BODY" }],
  }, "admin-id");
  assert.equal(exam.cmsStatus, "DRAFT");
  assert.equal(exam.isActive, false);
  assert.equal(exam.verification.status, "UNVERIFIED");
  assert.equal(exam.cmsReviewedBy, null);

  const governmentJob = buildCatalogDraftRecord("GovernmentJob", job, "admin-id");
  assert.equal(governmentJob.cmsStatus, "DRAFT");
  assert.equal(governmentJob.isActive, false);
  assert.equal(governmentJob.verification.status, "AWAITING VERIFICATION");
  assert.equal(governmentJob.verification.verifiedByAdmin, "");
});

test("apply selects only dry-run-valid nonduplicate rows", () => {
  const records = [
    { type: "EXAM", payload: { slug: "first" } },
    { type: "EXAM", payload: { slug: "duplicate" } },
    { type: "CERTIFICATION", payload: { slug: "third" } },
  ];
  const results = [
    { valid: true },
    { valid: false, duplicate: true },
    { valid: true },
  ];
  assert.deepEqual(getImportableRecords(records, results), [records[0], records[2]]);
});

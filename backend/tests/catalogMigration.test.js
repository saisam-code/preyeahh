import test from "node:test";
import assert from "node:assert/strict";
import {
  CATALOG_COLLECTION_MIGRATIONS,
  catalogDocumentsMatch,
  catalogIndexesMatch,
  transformCatalogDocument,
} from "../utils/catalogMigration.js";

test("catalog migration includes shared source inventory and government listings", () => {
  assert.ok(CATALOG_COLLECTION_MIGRATIONS.some(([source]) => source === "sourceinventories"));
  assert.ok(CATALOG_COLLECTION_MIGRATIONS.some(([source]) => source === "governmentnotifications"));
  assert.ok(CATALOG_COLLECTION_MIGRATIONS.some(([source]) => source === "examcertifications"));
});

test("catalog migration scopes mixed platform roles and opportunities away from tenant records", () => {
  const roleFilter = CATALOG_COLLECTION_MIGRATIONS.find(([source]) => source === "roles")[2];
  const opportunityFilter = CATALOG_COLLECTION_MIGRATIONS.find(([source]) => source === "opportunities")[2];
  assert.deepEqual(roleFilter, { institution: null });
  assert.deepEqual(opportunityFilter, { institution: null });
});

test("platform roles preserve IDs and map legacy branch tags without institution ownership", () => {
  const id = { toString: () => "branch-id" };
  const role = transformCatalogDocument("roles", {
    _id: "role-id",
    institution: null,
    branchIds: [id],
    branch: "ENG",
  }, new Map([["branch-id", "Engineering"]]));

  assert.equal(role._id, "role-id");
  assert.deepEqual(role.branchTags, ["Engineering"]);
  assert.equal(Object.hasOwn(role, "institution"), false);
});

test("catalog verification compares nested BSON-like values consistently", () => {
  const objectId = (value) => ({ toHexString: () => value });
  assert.equal(catalogDocumentsMatch(
    { _id: objectId("same"), checkedAt: new Date("2026-01-01"), nested: { b: 2, a: 1 } },
    { nested: { a: 1, b: 2 }, checkedAt: new Date("2026-01-01"), _id: objectId("same") }
  ), true);
  assert.equal(catalogDocumentsMatch({ value: 1 }, { value: 2 }), false);
});

test("catalog index comparison ignores server-specific metadata", () => {
  const source = {
    name: "sourceId_1",
    key: { sourceId: 1 },
    unique: true,
    ns: "preyeah.sourceinventories",
    v: 2,
  };
  const target = {
    name: "sourceId_1",
    key: { sourceId: 1 },
    unique: true,
    ns: "preyeah_resources.sourceinventories",
    v: 2,
  };
  assert.equal(catalogIndexesMatch(source, target), true);
  assert.equal(catalogIndexesMatch(source, { ...target, key: { other: 1 } }), false);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExploreOpportunityFilter,
  buildExploreRoleFilter,
} from "../controllers/exploreController.js";

test("selected role URL filter resolves against the role document id", () => {
  const roleId = "507f1f77bcf86cd799439011";
  const filter = buildExploreRoleFilter({
    role: roleId,
    domain: "507f191e810c19729de860ea",
    subdomain: "507f1f77bcf86cd799439012",
  });

  assert.equal(String(filter._id), roleId);
  assert.equal(filter.roleId, undefined);
  assert.equal(String(filter.domainId), "507f191e810c19729de860ea");
});

test("category filter resolves to the catalog category field", () => {
  const filter = buildExploreRoleFilter({ category: "Emerging" });
  assert.equal(filter.category, "Emerging");
});

test("opportunity categories are filtered from catalog records alongside role and stage", () => {
  const filter = buildExploreOpportunityFilter({
    category: "Science Entrance",
    kind: "EXAM",
    stage: "Undergraduate",
  });
  assert.equal(filter.category, "Science Entrance");
  assert.equal(filter.kind, "EXAM");
  assert.equal(filter.educationLevels, "Undergraduate");
});

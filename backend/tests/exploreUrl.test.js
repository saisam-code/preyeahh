import test from "node:test";
import assert from "node:assert/strict";
import {
  clearExploreFilters,
  removeLegacyBranchFilter,
  readExploreFilters,
  updateExploreFilter,
} from "../../frontend/src/utils/exploreUrl.js";

test("discovery filters can be restored from a shared URL", () => {
  const filters = readExploreFilters(new URLSearchParams(
    "tab=resources&domain=tech-eng&sub=software&q=cloud&stage=Undergraduate&category=Emerging&difficulty=beginner"
  ));

  assert.deepEqual(filters, {
    tab: "resources",
    domain: "tech-eng",
    sub: "software",
    role: "",
    q: "cloud",
    stage: "Undergraduate",
    category: "Emerging",
    difficulty: "beginner",
  });
});

test("changing domains clears dependent selections and closing a role preserves other filters", () => {
  const current = new URLSearchParams("tab=roles&domain=tech-eng&sub=software&role=role-id&q=cloud");
  const changedDomain = updateExploreFilter(current, "domain", "science-res");
  assert.equal(changedDomain.get("domain"), "science-res");
  assert.equal(changedDomain.has("sub"), false);
  assert.equal(changedDomain.has("role"), false);

  const closedRole = updateExploreFilter(current, "role", "");
  assert.equal(closedRole.has("role"), false);
  assert.equal(closedRole.get("q"), "cloud");
});

test("clearing discovery filters retains the active tab and invalid tabs normalize safely", () => {
  assert.equal(clearExploreFilters("resources").toString(), "tab=resources");
  assert.equal(readExploreFilters(new URLSearchParams("tab=private")).tab, "roles");
});

test("category stays URL-backed and legacy branch is removed", () => {
  const current = new URLSearchParams("tab=roles&branch=CSE&q=designer");
  const updated = updateExploreFilter(current, "category", "Creative");
  assert.equal(updated.get("category"), "Creative");
  assert.equal(updated.has("branch"), false);
  assert.equal(removeLegacyBranchFilter(current).has("branch"), false);
});

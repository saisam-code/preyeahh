import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDiscoveryActionUrl,
  DISCOVERY_ROUTE_PATTERNS,
  parseDiscoveryRoleIds,
} from "../../frontend/src/utils/discoveryNavigation.js";

test("discovery route patterns cover the requested hierarchy and capabilities", () => {
  assert.deepEqual(DISCOVERY_ROUTE_PATTERNS, [
    "/discovery",
    "/discovery/domain/:slug",
    "/discovery/role/:id",
    "/discovery/compare",
    "/discovery/switch",
    "/discovery/experiments",
    "/discovery/financial",
    "/discovery/outcomes",
    "/discovery/government",
  ]);
});

test("role actions preserve filters and preselect the role at their destination", () => {
  const filters = "q=design&stage=Undergraduate&tab=roles";
  const roleId = "507f1f77bcf86cd799439011";

  assert.equal(
    buildDiscoveryActionUrl("role", roleId, filters),
    `/discovery/role/${roleId}?${filters}`
  );
  assert.equal(
    buildDiscoveryActionUrl("switch", roleId, filters),
    `/discovery/switch?${filters}&role=${roleId}`
  );
  assert.equal(
    buildDiscoveryActionUrl("experiments", roleId, filters),
    `/discovery/experiments?${filters}&role=${roleId}`
  );
  assert.equal(
    buildDiscoveryActionUrl("financial", roleId, filters),
    `/discovery/financial?${filters}&role=${roleId}`
  );
  assert.equal(
    buildDiscoveryActionUrl("compare", roleId, filters),
    `/discovery/compare?${filters}&roles=${roleId}`
  );
});

test("comparison actions retain existing role selections without duplicates", () => {
  const roleId = "507f1f77bcf86cd799439011";
  const otherRoleId = "507f1f77bcf86cd799439012";
  const url = buildDiscoveryActionUrl("compare", roleId, `roles=${roleId},${otherRoleId}&q=math`);
  const [path, query] = url.split("?");

  assert.equal(path, "/discovery/compare");
  assert.equal(new URLSearchParams(query).get("q"), "math");
  assert.equal(new URLSearchParams(query).get("roles"), `${roleId},${otherRoleId}`);
  assert.deepEqual(parseDiscoveryRoleIds(new URLSearchParams(`roles=${roleId},${otherRoleId}`)), [roleId, otherRoleId]);
});

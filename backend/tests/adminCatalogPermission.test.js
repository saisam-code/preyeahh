import test from "node:test";
import assert from "node:assert/strict";
import catalogRoutes, { requireCatalogAdmin } from "../routes/adminCatalogRoutes.js";

test("catalog write routes reject non-admin roles", () => {
  assert.throws(
    () => requireCatalogAdmin({ user: { role: "student" } }, {}, () => {}),
    (error) => error.statusCode === 403
  );
  assert.throws(
    () => requireCatalogAdmin({}, {}, () => {}),
    (error) => error.statusCode === 403
  );
});

test("catalog write routes permit administrators", () => {
  let continued = false;
  requireCatalogAdmin({ user: { role: "admin" } }, {}, () => { continued = true; });
  assert.equal(continued, true);
});

test("the import apply endpoint is mounted behind the shared admin guard", () => {
  const applyRoute = catalogRoutes.stack.find((layer) => layer.route?.path === "/import/apply");
  assert.ok(applyRoute);
  assert.equal(applyRoute.route.methods.post, true);
  assert.ok(catalogRoutes.stack.some((layer) => layer.handle === requireCatalogAdmin));
});

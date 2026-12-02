import test from "node:test";
import assert from "node:assert/strict";
import { requireRole, requirePermission } from "../middleware/rbac.js";

test("requireRole rejects anonymous and unauthorized roles", () => {
  const middleware = requireRole("student");
  let statusCode = null;
  try {
    middleware({}, {}, () => {});
  } catch (error) {
    statusCode = error.statusCode;
  }
  assert.equal(statusCode, 403);
});

test("requireRole accepts an allowed role", () => {
  const middleware = requireRole("student");
  let called = false;
  middleware({ user: { role: "student" } }, {}, () => { called = true; });
  assert.equal(called, true);
});

test("requirePermission blocks unsupported resource actions", () => {
  const middleware = requirePermission("moderation", "decide");
  let statusCode = null;
  try {
    middleware({ user: { role: "student" } }, {}, () => {});
  } catch (error) {
    statusCode = error.statusCode;
  }
  assert.equal(statusCode, 403);
});

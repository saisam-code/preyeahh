import test from "node:test";
import assert from "node:assert/strict";
import { requireCsrf } from "../middleware/csrf.js";

test("requireCsrf rejects missing CSRF token", () => {
  let statusCode = null;
  try {
    requireCsrf(
      { cookies: {}, get: () => "" },
      {},
      () => {}
    );
  } catch (error) {
    statusCode = error.statusCode;
  }
  assert.equal(statusCode, 403);
});

test("requireCsrf accepts matching cookie and header", () => {
  const token = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  let called = false;
  requireCsrf(
    {
      cookies: { pp_csrf: token },
      get: (name) => name === "x-csrf-token" ? token : "",
    },
    {},
    () => { called = true; }
  );
  assert.equal(called, true);
});

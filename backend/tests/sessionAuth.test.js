import test from "node:test";
import assert from "node:assert/strict";
import {
  issueTokens,
  refreshCookieOptions,
  signRefreshToken,
  verifyRefreshToken,
} from "../services/tokenService.js";
import { invalidateRefreshSessions } from "../services/sessionService.js";

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";

const roles = ["student", "guide", "admin", "parent", "institution"];

function responseDouble() {
  return {
    cleared: [],
    cookies: [],
    clearCookie(name, options) {
      this.cleared.push({ name, options });
    },
    cookie(name, value, options) {
      this.cookies.push({ name, value, options });
    },
  };
}

test("issuing a persistent session clears other role cookies and remembers its persistence mode", () => {
  const res = responseDouble();
  const token = issueTokens(res, { _id: "student-id", refreshTokenVersion: 4 }, "student");

  assert.ok(token);
  assert.deepEqual(res.cleared.map(({ name }) => name), roles
    .filter((role) => role !== "student")
    .map((role) => `pp_rt_${role}`));
  assert.equal(res.cookies.length, 1);
  assert.equal(res.cookies[0].name, "pp_rt_student");
  assert.equal(res.cookies[0].options.maxAge, 7 * 24 * 60 * 60 * 1000);
  assert.equal(verifyRefreshToken(res.cookies[0].value).sessionOnly, false);
});

test("shared-device sessions use browser-session cookies and retain that mode on refresh", () => {
  const res = responseDouble();
  issueTokens(res, { _id: "student-id", refreshTokenVersion: 4 }, "student", { sessionOnly: true });

  assert.equal(Object.hasOwn(res.cookies[0].options, "maxAge"), false);
  assert.equal(verifyRefreshToken(res.cookies[0].value).sessionOnly, true);
  assert.equal(Object.hasOwn(refreshCookieOptions({ sessionOnly: true }), "maxAge"), false);
});

test("logout invalidates every valid role cookie version and clears every role cookie", async () => {
  const updates = [];
  const fakeModel = {
    async updateOne(filter, update) {
      updates.push({ filter, update });
    },
  };
  const modelByRole = { student: fakeModel, parent: fakeModel };
  const res = responseDouble();
  await invalidateRefreshSessions(
    {
      cookies: {
        pp_rt_student: signRefreshToken("student-id", "student", 2),
        pp_rt_parent: signRefreshToken("parent-id", "parent", 0),
        pp_rt_guide: "invalid-token",
      },
    },
    res,
    modelByRole
  );

  assert.deepEqual(
    updates.map(({ filter }) => filter._id).sort(),
    ["parent-id", "student-id"]
  );
  assert.ok(updates.every(({ update }) => update.$inc.refreshTokenVersion === 1));
  assert.deepEqual(
    res.cleared.map(({ name }) => name).sort(),
    roles.map((role) => `pp_rt_${role}`).sort()
  );
});

import test from "node:test";
import assert from "node:assert/strict";
import { getCareerRoleFacts } from "../../frontend/src/utils/careerRoleFacts.js";

test("missing career facts remain absent for the role detail empty state", () => {
  assert.deepEqual(getCareerRoleFacts({}), []);
});

test("unverified facts are omitted while sourced verified facts retain their evidence", () => {
  assert.deepEqual(getCareerRoleFacts({
    salaryRange: { starting: { value: "INR 50,000", kind: "UNVERIFIED", source: "" } },
    competitionLevel: { value: "High", kind: "VERIFIED", source: "https://example.org/report" },
  }), [
    {
      key: "competition",
      label: "Competition",
      value: "High",
      kind: "VERIFIED",
      source: "https://example.org/report",
    },
  ]);
});

import test from "node:test";
import assert from "node:assert/strict";
import { validationResult } from "express-validator";
import { changeGoalRules } from "../validators/studentValidator.js";

test("student goal endpoint accepts a catalog role association", async () => {
  const req = {
    body: {
      goalTitle: "Career from catalog",
      roleId: "507f1f77bcf86cd799439011",
      type: "EXPLORING",
      origin: "DISCOVERY",
    },
  };
  await Promise.all(changeGoalRules.map((rule) => rule.run(req)));
  assert.equal(validationResult(req).isEmpty(), true);
});

test("student goal endpoint rejects an invalid catalog role id", async () => {
  const req = { body: { goalTitle: "Career from catalog", roleId: "not-an-id" } };
  await Promise.all(changeGoalRules.map((rule) => rule.run(req)));
  assert.equal(validationResult(req).isEmpty(), false);
});

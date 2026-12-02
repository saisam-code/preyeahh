import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { resourceConnection } from "../config/resourceDb.js";
import { registerResourceModels } from "../models/resources/index.js";
import { getCatalogModel } from "../repositories/catalogRepository.js";

registerResourceModels();

test("shared catalog models are registered on the Resources DB connection", () => {
  for (const name of [
    "Branch",
    "CareerDomain",
    "CareerSubdomain",
    "CareerRole",
    "Resource",
    "Opportunity",
    "GovernmentJob",
    "GovernmentNotification",
    "ExamCertification",
  ]) {
    assert.ok(resourceConnection.models[name], `${name} is registered on Resources DB`);
  }
  assert.equal(resourceConnection.models.CareerRole.db, resourceConnection);
});

test("catalog model lookup preserves legacy User DB models in user mode", () => {
  const previousSource = process.env.CATALOG_SOURCE;
  process.env.CATALOG_SOURCE = "user";
  mongoose.model("Role", new mongoose.Schema({ title: String }, { collection: "roles" }));
  try {
    assert.equal(getCatalogModel("CareerRole"), mongoose.model("Role"));
  } finally {
    if (previousSource === undefined) delete process.env.CATALOG_SOURCE;
    else process.env.CATALOG_SOURCE = previousSource;
  }
});

test("resource catalog lookup fails explicitly when Resources DB is unavailable", () => {
  const previousSource = process.env.CATALOG_SOURCE;
  process.env.CATALOG_SOURCE = "resources";
  try {
    assert.throws(() => getCatalogModel("CareerRole"), { statusCode: 503 });
  } finally {
    if (previousSource === undefined) delete process.env.CATALOG_SOURCE;
    else process.env.CATALOG_SOURCE = previousSource;
  }
});

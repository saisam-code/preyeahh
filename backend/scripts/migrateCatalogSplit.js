import "dotenv/config";
import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";
import {
  CATALOG_COLLECTION_MIGRATIONS,
  catalogDocumentsMatch,
  catalogIndexOptions,
  catalogIndexesMatch,
  transformCatalogDocument,
} from "../utils/catalogMigration.js";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const apply = args.has("--apply");
if (dryRun && apply) throw new Error("Use either --dry-run or --apply, not both");
const reportArg = process.argv.find((argument) => argument.startsWith("--report="));
const reportPath = reportArg
  ? reportArg.split("=", 2)[1]
  : path.join("reports", `catalog-split-${Date.now()}.json`);

if (!dryRun && !apply) {
  throw new Error("Choose --dry-run or explicitly pass --apply to copy catalog records");
}

const uri = process.env.MONGO_URI;
const resourceUri = process.env.RESOURCE_MONGO_URI || uri;
const userDbName = process.env.USER_DB_NAME || "preyeah";
const resourceDbName = process.env.RESOURCE_DB_NAME || "preyeah_resources";

if (!uri) throw new Error("MONGO_URI is required");
if (!resourceUri) throw new Error("RESOURCE_MONGO_URI or MONGO_URI is required");

const batchSize = 5000;

async function writeReport(report) {
  const absoluteReportPath = path.resolve(reportPath);
  fs.mkdirSync(path.dirname(absoluteReportPath), { recursive: true });
  fs.writeFileSync(absoluteReportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  console.log(`Report: ${absoluteReportPath}`);
}

function chunksFrom(cursor) {
  return {
    async *[Symbol.asyncIterator]() {
      let chunk = [];
      for await (const document of cursor) {
        chunk.push(document);
        if (chunk.length === batchSize) {
          yield chunk;
          chunk = [];
        }
      }
      if (chunk.length) yield chunk;
    },
  };
}

async function inspectCollection(source, target, filter, transform) {
  const result = {
    sourceCount: await source.countDocuments(filter),
    targetCountBefore: await target.countDocuments({}),
    existingWithSameId: 0,
    matchingDocuments: 0,
    contentConflicts: 0,
    missing: 0,
    inserted: 0,
    verifiedAfterCopy: 0,
    verificationConflicts: 0,
    targetCountAfter: null,
  };

  for await (const rows of chunksFrom(source.find(filter).batchSize(batchSize))) {
    const expectedRows = rows.map(transform);
    const existingRows = await target.find({
      _id: { $in: expectedRows.map((row) => row._id) },
    }).toArray();
    const existingById = new Map(existingRows.map((row) => [String(row._id), row]));

    for (const expected of expectedRows) {
      const existing = existingById.get(String(expected._id));
      if (!existing) {
        result.missing += 1;
      } else {
        result.existingWithSameId += 1;
        if (catalogDocumentsMatch(existing, expected)) result.matchingDocuments += 1;
        else result.contentConflicts += 1;
      }
    }
  }

  return result;
}

async function copyAndVerify(source, target, filter, transform, result) {
  for await (const rows of chunksFrom(source.find(filter).batchSize(batchSize))) {
    const expectedRows = rows.map(transform);
    const ids = expectedRows.map((row) => row._id);
    const existingRows = await target.find({ _id: { $in: ids } }).toArray();
    const existingById = new Map(existingRows.map((row) => [String(row._id), row]));
    const missingRows = [];

    for (const expected of expectedRows) {
      const existing = existingById.get(String(expected._id));
      if (!existing) missingRows.push(expected);
      else if (!catalogDocumentsMatch(existing, expected)) {
        throw new Error(`Catalog content changed after preflight for ${String(expected._id)}`);
      }
    }

    if (missingRows.length) {
      const insertResult = await target.insertMany(missingRows, { ordered: true });
      result.inserted += Object.keys(insertResult.insertedIds).length;
    }

    const verifiedRows = await target.find({ _id: { $in: ids } }).toArray();
    const verifiedById = new Map(verifiedRows.map((row) => [String(row._id), row]));
    for (const expected of expectedRows) {
      const actual = verifiedById.get(String(expected._id));
      if (!actual || !catalogDocumentsMatch(actual, expected)) {
        result.verificationConflicts += 1;
      } else {
        result.verifiedAfterCopy += 1;
      }
    }
  }

  result.targetCountAfter = await target.countDocuments({});
}

async function syncIndexes(source, target) {
  const sourceIndexes = await source.listIndexes().toArray();
  let targetIndexes = [];
  try {
    targetIndexes = await target.listIndexes().toArray();
  } catch (error) {
    if (error.codeName !== "NamespaceNotFound" && error.code !== 26) throw error;
  }

  const targetByName = new Map(targetIndexes.map((index) => [index.name, index]));
  const report = { sourceIndexCount: sourceIndexes.length, created: 0, matched: 0, conflicts: 0 };
  for (const index of sourceIndexes.filter((item) => item.name !== "_id_")) {
    const existing = targetByName.get(index.name);
    if (existing) {
      if (catalogIndexesMatch(existing, index)) report.matched += 1;
      else report.conflicts += 1;
      continue;
    }

    await target.createIndex(index.key, catalogIndexOptions(index));
    report.created += 1;
  }
  return report;
}

async function main() {
  let resourceConnection;
  try {
    await mongoose.connect(uri, {
      dbName: userDbName,
      autoIndex: false,
      serverSelectionTimeoutMS: 10000,
    });

    resourceConnection = await mongoose
      .createConnection(resourceUri, {
        dbName: resourceDbName,
        autoIndex: false,
        serverSelectionTimeoutMS: 10000,
      })
      .asPromise();

    const sourceDb = mongoose.connection.db;
    const targetDb = resourceConnection.db;
    const branchNames = new Map(
      (await sourceDb.collection("branches")
        .find({}, { projection: { _id: 1, name: 1 } })
        .toArray())
        .map((branch) => [String(branch._id), branch.name])
    );
    const report = {
      migration: "migrate:catalog-split",
      dryRun,
      userDbName,
      resourceDbName,
      sourceDataDeleted: false,
      startedAt: new Date().toISOString(),
      collections: {},
    };

    for (const [sourceName, targetName, filter] of CATALOG_COLLECTION_MIGRATIONS) {
      const source = sourceDb.collection(sourceName);
      const target = targetDb.collection(targetName);
      const transform = (row) => transformCatalogDocument(sourceName, row, branchNames);
      report.collections[sourceName] = {
        targetCollection: targetName,
        ...await inspectCollection(source, target, filter, transform),
      };
    }

    const conflicts = Object.entries(report.collections)
      .filter(([, result]) => result.contentConflicts > 0)
      .map(([name]) => name);

    if (apply && conflicts.length) {
      report.blockedByContentConflicts = conflicts;
      report.completedAt = new Date().toISOString();
      await writeReport(report);
      throw new Error(`Copy blocked; resolve target content conflicts in: ${conflicts.join(", ")}`);
    }

    if (apply) {
      for (const [sourceName, targetName, filter] of CATALOG_COLLECTION_MIGRATIONS) {
        await copyAndVerify(
          sourceDb.collection(sourceName),
          targetDb.collection(targetName),
          filter,
          (row) => transformCatalogDocument(sourceName, row, branchNames),
          report.collections[sourceName]
        );
      }

      for (const sourceName of ["sourceinventories", "governmentnotifications"]) {
        report.collections[sourceName].indexes = await syncIndexes(
          sourceDb.collection(sourceName),
          targetDb.collection(sourceName)
        );
      }
    }

    report.completedAt = new Date().toISOString();
    await writeReport(report);

    const verificationFailures = Object.entries(report.collections)
      .filter(([, result]) =>
        result.verificationConflicts > 0 || result.indexes?.conflicts > 0
      )
      .map(([name]) => name);
    if (verificationFailures.length) {
      throw new Error(`Post-copy verification failed for: ${verificationFailures.join(", ")}`);
    }
  } finally {
    await Promise.allSettled([
      mongoose.connection.readyState === 0 ? Promise.resolve() : mongoose.connection.close(),
      resourceConnection && resourceConnection.readyState !== 0
        ? resourceConnection.close()
        : Promise.resolve(),
    ]);
  }
}

main().catch((error) => {
  console.error(`[migrate:catalog-split] ${error.message}`);
  process.exit(1);
});

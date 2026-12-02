import "dotenv/config";
import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const reportArg = process.argv.find((argument) => argument.startsWith("--report="));
const reportPath = reportArg
  ? reportArg.split("=", 2)[1]
  : path.join("reports", `catalog-split-${Date.now()}.json`);

const uri = process.env.MONGO_URI;
const resourceUri = process.env.RESOURCE_MONGO_URI || uri;
const userDbName = process.env.USER_DB_NAME || "preyeah";
const resourceDbName = process.env.RESOURCE_DB_NAME || "preyeah_resources";

if (!uri) throw new Error("MONGO_URI is required");
if (!resourceUri) throw new Error("RESOURCE_MONGO_URI or MONGO_URI is required");

const collections = [
  ["careerdomains", "careerdomains", {}],
  ["careersubdomains", "careersubdomains", {}],
  ["branches", "branches", {}],
  ["roles", "careerroles", { institution: null }],
  ["resources", "resources", {}],
  ["governmentjobs", "governmentjobs", {}],
  ["opportunities", "opportunities", { institution: { $exists: false } }],
];

async function main() {
  await mongoose.connect(uri, {
    dbName: userDbName,
    autoIndex: false,
    serverSelectionTimeoutMS: 10000,
  });

  const resourceConnection = await mongoose
    .createConnection(resourceUri, {
      dbName: resourceDbName,
      autoIndex: false,
      serverSelectionTimeoutMS: 10000,
    })
    .asPromise();

  const report = {
    migration: "migrate:catalog-split",
    dryRun,
    userDbName,
    resourceDbName,
    startedAt: new Date().toISOString(),
    collections: {},
  };

  const branchNames = new Map(
    (await mongoose.connection.db
      .collection("branches")
      .find({}, { projection: { _id: 1, name: 1 } })
      .toArray())
      .map((branch) => [String(branch._id), branch.name])
  );

  for (const [sourceName, targetName, filter] of collections) {
    const source = mongoose.connection.db.collection(sourceName);
    const target = resourceConnection.db.collection(targetName);
    const sourceCount = await source.countDocuments(filter);
    const existingCount = await target.countDocuments({});
    const overlappingIds = await source
      .find(filter)
      .project({ _id: 1 })
      .toArray();
    const sourceIds = overlappingIds.map((item) => item._id);
    const existingWithSameId = sourceIds.length
      ? await target.countDocuments({ _id: { $in: sourceIds } })
      : 0;

    let inserted = 0;
    let updated = 0;

    if (!dryRun) {
      const sourceRows = await source.find(filter).toArray();
      for (const row of sourceRows) {
        let targetRow = { ...row };

        if (sourceName === "roles") {
          targetRow = {
            ...targetRow,
            branchTags: Array.isArray(row.branchIds)
              ? row.branchIds
                  .map((branchId) => branchNames.get(String(branchId)))
                  .filter(Boolean)
              : [],
            isPublished: row.isPublished !== false,
            isArchived: row.isArchived === true,
          };
          if (!targetRow.branchTags.length && row.branch) {
            targetRow.branchTags = [row.branch];
          }
          delete targetRow.institution;
        } else if (sourceName === "resources") {
          targetRow = {
            ...targetRow,
            isPublished: row.isPublished !== false && row.isActive !== false,
            isArchived: row.isArchived === true,
          };
        }

        const existing = await target.findOne({ _id: targetRow._id });
        if (!existing) {
          await target.insertOne(targetRow);
          inserted += 1;
        } else {
          await target.replaceOne({ _id: targetRow._id }, targetRow);
          updated += 1;
        }
      }
    }

    report.collections[sourceName] = {
      targetCollection: targetName,
      sourceCount,
      targetCountBefore: existingCount,
      existingWithSameId,
      inserted,
      updated,
    };
  }

  report.completedAt = new Date().toISOString();
  const absoluteReportPath = path.resolve(reportPath);
  fs.mkdirSync(path.dirname(absoluteReportPath), { recursive: true });
  fs.writeFileSync(absoluteReportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  console.log(`Report: ${absoluteReportPath}`);

  await Promise.allSettled([
    mongoose.connection.close(),
    resourceConnection.close(),
  ]);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

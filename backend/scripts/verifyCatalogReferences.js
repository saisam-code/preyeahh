import "dotenv/config";
import mongoose from "mongoose";

const uri = process.env.MONGO_URI;
const resourceUri = process.env.RESOURCE_MONGO_URI || uri;
const userDbName = process.env.USER_DB_NAME || "preyeah";
const resourceDbName = process.env.RESOURCE_DB_NAME || "preyeah_resources";

if (!uri) throw new Error("MONGO_URI is required");
if (!resourceUri) throw new Error("RESOURCE_MONGO_URI or MONGO_URI is required");

async function main() {
  const userConnection = await mongoose
    .createConnection(uri, { dbName: userDbName, autoIndex: false })
    .asPromise();
  const resourceConnection = await mongoose
    .createConnection(resourceUri, { dbName: resourceDbName, autoIndex: false })
    .asPromise();

  const report = {
    userDbName,
    resourceDbName,
    checkedAt: new Date().toISOString(),
    orphans: {},
  };

  const domainIds = new Set(
    (await resourceConnection.db.collection("careerdomains").find({}, { projection: { _id: 1 } }).toArray())
      .map((item) => String(item._id))
  );
  const roleIds = new Set(
    (await resourceConnection.db.collection("careerroles").find({}, { projection: { _id: 1 } }).toArray())
      .map((item) => String(item._id))
  );

  const studentGoals = await userConnection.db.collection("studentgoals").find({
    careerRoleId: { $exists: true, $ne: null },
  }).project({ _id: 1, careerRoleId: 1 }).toArray();
  report.orphans.StudentGoalCareerRole = studentGoals
    .filter((item) => !roleIds.has(String(item.careerRoleId)))
    .map((item) => ({ studentGoalId: String(item._id), careerRoleId: String(item.careerRoleId) }));

  const roles = await userConnection.db.collection("roles").find({
    domainId: { $exists: true, $ne: null },
  }).project({ _id: 1, domainId: 1 }).toArray();
  report.orphans.RoleDomain = roles
    .filter((item) => !domainIds.has(String(item.domainId)))
    .map((item) => ({ roleId: String(item._id), domainId: String(item.domainId) }));

  console.log(JSON.stringify(report, null, 2));
  await Promise.allSettled([userConnection.close(), resourceConnection.close()]);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

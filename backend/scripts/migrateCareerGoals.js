import "dotenv/config";
import mongoose from "mongoose";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const uri = process.env.MONGO_URI;
const dbName = process.env.USER_DB_NAME || "preyeah";

if (!uri) throw new Error("MONGO_URI is required");

async function main() {
  await mongoose.connect(uri, { dbName, autoIndex: false });
  const students = mongoose.connection.db.collection("students");
  const goals = mongoose.connection.db.collection("studentgoals");
  const roleInterests = mongoose.connection.db.collection("roleinterests");

  const studentRows = await students.find({}).toArray();
  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const student of studentRows) {
    const preferences = student.preferences || {};
    const values = [
      [preferences.primaryCareerGoal || preferences.targetRole, "PRIMARY", "CURRENT_GOAL"],
      [preferences.alternativeCareerGoal, "ALTERNATIVE", "DISCOVERY"],
      ...(Array.isArray(preferences.exploringCareers)
        ? preferences.exploringCareers.map((title) => [title, "EXPLORING", "DISCOVERY"])
        : []),
    ];

    for (const [goalTitle, type, origin] of values) {
      const title = typeof goalTitle === "string" ? goalTitle.trim() : "";
      if (!title) continue;
      const existing = await goals.findOne({ student: student._id, goalTitle: title });
      if (existing) {
        skipped += 1;
        if (!existing.careerTitleSnapshot && !dryRun) {
          await goals.updateOne(
            { _id: existing._id },
            { $set: { careerTitleSnapshot: title } }
          );
          updated += 1;
        }
        continue;
      }
      if (!dryRun) {
        await goals.insertOne({
          student: student._id,
          roleId: null,
          careerRoleId: null,
          careerTitleSnapshot: title,
          goalTitle: title,
          type,
          status: "ACTIVE",
          origin,
          previousGoalTitle: "",
          changeReason: "",
          history: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      created += 1;
    }

    const interests = await roleInterests.find({ student: student._id }).toArray();
    for (const interest of interests) {
      const title = String(interest.roleName || "").trim();
      if (!title) continue;
      if (await goals.findOne({ student: student._id, goalTitle: title })) {
        skipped += 1;
        continue;
      }
      if (!dryRun) {
        await goals.insertOne({
          student: student._id,
          roleId: interest.role || null,
          careerRoleId: interest.role || null,
          careerTitleSnapshot: title,
          goalTitle: title,
          type: interest.committed ? "PRIMARY" : "INTEREST",
          status: "ACTIVE",
          origin: "DISCOVERY",
          previousGoalTitle: "",
          changeReason: "",
          history: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      created += 1;
    }
  }

  const report = {
    migration: "migrate:career-goals",
    dryRun,
    dbName,
    studentCount: studentRows.length,
    created,
    updated,
    skipped,
    completedAt: new Date().toISOString(),
  };
  console.log(JSON.stringify(report, null, 2));
  await mongoose.connection.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

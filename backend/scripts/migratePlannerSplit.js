import "dotenv/config";
import mongoose from "mongoose";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const uri = process.env.MONGO_URI;
const dbName = process.env.USER_DB_NAME || "preyeah";

if (!uri) throw new Error("MONGO_URI is required");

async function main() {
  await mongoose.connect(uri, { dbName, autoIndex: false });
  const plans = await mongoose.connection.db.collection("personalcareerplans").find({}).toArray();
  const counts = { plans: plans.length, tasks: 0, milestones: 0, reviews: 0, profiles: 0 };

  for (const plan of plans) {
    counts.tasks += (plan.tasks || []).length;
    counts.milestones += (plan.milestones || []).length;
    counts.reviews += (plan.reviews || []).length;
    counts.profiles += 1;

    if (!dryRun) {
      const now = new Date();
      const studentId = plan.student;

      await mongoose.connection.db.collection("plannerprofiles").updateOne(
        { student: studentId },
        {
          $setOnInsert: {
            student: studentId,
            timezone: "UTC",
            weeklyHoursAvailable: plan.weeklyHoursAvailable || 14,
            preferredWorkingHours: plan.preferredWorkingHours || "Evening",
            restDays: [0],
            dailyLoadCapMinutes: 120,
            createdAt: now,
          },
          $set: { updatedAt: now },
        },
        { upsert: true }
      );

      if (plan.tasks?.length) {
        await mongoose.connection.db.collection("plannertasks").bulkWrite(
          plan.tasks.map((task) => ({
            updateOne: {
              filter: { student: studentId, title: task.title, scheduledDate: task.scheduledDate },
              update: {
                $setOnInsert: {
                  student: studentId,
                  title: task.title,
                  description: task.description || "",
                  category: task.category || "Skill development",
                  priority: task.priority || "Medium",
                  status: task.status || "Not Started",
                  scheduledDate: task.scheduledDate,
                  startTime: task.startTime || "",
                  endTime: task.endTime || "",
                  durationMinutes: task.durationMinutes || 45,
                  timezone: "UTC",
                  isApproved: task.isCompleted ? true : false,
                  isCompleted: task.isCompleted === true,
                  completedAt: task.completedAt || null,
                  aiGenerated: task.aiGenerated === true,
                  revision: 0,
                  deletedAt: null,
                  createdAt: now,
                },
                $set: { updatedAt: now },
              },
              upsert: true,
            },
          }))
        );
      }

      if (plan.milestones?.length) {
        await mongoose.connection.db.collection("plannermilestones").bulkWrite(
          plan.milestones.map((milestone) => ({
            updateOne: {
              filter: { student: studentId, title: milestone.title },
              update: {
                $setOnInsert: {
                  student: studentId,
                  title: milestone.title,
                  description: milestone.description || "",
                  timeHorizon: milestone.timeHorizon || "Next Milestone",
                  targetDate: milestone.targetDate || null,
                  status: milestone.isCompleted ? "Completed" : "Not Started",
                  completedAt: milestone.completedAt || null,
                  evidenceIds: [],
                  revision: 0,
                  createdAt: now,
                },
                $set: { updatedAt: now },
              },
              upsert: true,
            },
          }))
        );
      }
    }
  }

  console.log(JSON.stringify({
    migration: "migrate:planner-split",
    dryRun,
    dbName,
    ...counts,
    completedAt: new Date().toISOString(),
  }, null, 2));
  await mongoose.connection.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

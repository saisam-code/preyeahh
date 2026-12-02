import { PlannerSchedule } from "../../models/PlannerModels.js";

export function generateDeterministicSchedule({ tasks = [], availability = {}, timezone = "UTC", periodStart, periodEnd }) {
  const sorted = [...tasks].sort((a, b) => {
    const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    return (rank[a.priority] ?? 2) - (rank[b.priority] ?? 2);
  });
  const dailyCap = availability.dailyLoadCapMinutes || 120;
  const proposedTasks = [];
  const unscheduledTasks = [];
  const loadByDate = {};

  for (const task of sorted) {
    const date = task.scheduledDate || periodStart;
    const duration = Math.min(Math.max(Number(task.durationMinutes) || 45, 15), 480);
    loadByDate[date] = loadByDate[date] || 0;
    if (loadByDate[date] + duration <= dailyCap) {
      proposedTasks.push({ ...task, scheduledDate: date, timezone, isApproved: false });
      loadByDate[date] += duration;
    } else {
      unscheduledTasks.push({
        ...task,
        reason: "Daily load cap reached or availability is insufficient",
      });
    }
  }

  return {
    proposedTasks,
    unscheduledTasks,
    explanation: [
      "Tasks are ordered by priority.",
      "Daily work stays within the configured load cap.",
      "The proposal does not alter approved completed work.",
    ],
  };
}

export async function createScheduleProposal({ studentId, tasks, availability, timezone, periodStart, periodEnd }) {
  await PlannerSchedule.updateMany(
    { student: studentId, status: "PROPOSED" },
    { $set: { status: "SUPERSEDED" } }
  );
  const result = generateDeterministicSchedule({
    tasks,
    availability,
    timezone,
    periodStart,
    periodEnd,
  });
  return PlannerSchedule.create({
    student: studentId,
    status: "PROPOSED",
    version: await PlannerSchedule.countDocuments({ student: studentId }) + 1,
    periodStart,
    periodEnd,
    timezone,
    ...result,
  });
}

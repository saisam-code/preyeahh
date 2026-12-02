import test from "node:test";
import assert from "node:assert/strict";
import {
  generateDeterministicSchedule,
} from "../services/planner/scheduleGenerationService.js";

test("schedule prioritizes critical tasks and respects the daily load cap", () => {
  const result = generateDeterministicSchedule({
    periodStart: "2026-12-01",
    periodEnd: "2026-12-07",
    timezone: "Asia/Kolkata",
    availability: { dailyLoadCapMinutes: 90 },
    tasks: [
      { title: "Low task", priority: "Low", durationMinutes: 60, scheduledDate: "2026-12-01" },
      { title: "Critical task", priority: "Critical", durationMinutes: 60, scheduledDate: "2026-12-01" },
      { title: "Unscheduled task", priority: "Medium", durationMinutes: 60, scheduledDate: "2026-12-01" },
    ],
  });

  assert.equal(result.proposedTasks[0].title, "Critical task");
  assert.equal(result.proposedTasks.length, 1);
  assert.deepEqual(
    result.unscheduledTasks.map((task) => task.title),
    ["Unscheduled task", "Low task"]
  );
});

test("schedule proposal does not mark tasks approved", () => {
  const result = generateDeterministicSchedule({
    periodStart: "2026-12-01",
    periodEnd: "2026-12-07",
    availability: { dailyLoadCapMinutes: 120 },
    tasks: [{ title: "Study", priority: "High", durationMinutes: 45, scheduledDate: "2026-12-01" }],
  });
  assert.equal(result.proposedTasks[0].isApproved, false);
});

test("missing availability still produces a bounded proposal", () => {
  const result = generateDeterministicSchedule({
    periodStart: "2026-12-01",
    periodEnd: "2026-12-07",
    tasks: [{ title: "Task", priority: "Medium", durationMinutes: 45, scheduledDate: "2026-12-01" }],
  });
  assert.equal(result.proposedTasks.length, 1);
  assert.ok(result.explanation.length > 0);
});

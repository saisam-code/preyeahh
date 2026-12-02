export function toStudentGoalPayload({ title, goalType }) {
  return {
    goalTitle: title.trim(),
    type: goalType,
    status: "ACTIVE",
    origin: "CURRENT_GOAL",
  };
}

export function getPlannerTabView(activeTab) {
  if (activeTab === "proof") return "proof";
  if (activeTab === "today" || activeTab === "week") return "schedule";
  if (activeTab === "month") return "month";
  if (activeTab === "milestones") return "milestones";
  if (activeTab === "goals") return "goals";
  return "analytics";
}

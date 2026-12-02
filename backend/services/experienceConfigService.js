import { ExperienceProfile } from "../models/UserDomainModels.js";
import StudentGoal from "../models/StudentGoal.js";

export function deriveExperienceConfig(student, profile, goals) {
  const stage = student.preferences?.educationStage || "";
  const interests = profile?.interests?.length
    ? profile.interests
    : student.preferences?.interests || [];
  const hasPrimaryGoal = goals.some((goal) => goal.type === "PRIMARY" && goal.status === "ACTIVE");

  const sections = [
    "discover",
    "planner",
    "learn",
    "build",
    "opportunities",
    "guides",
  ];

  if (["Class 6-8", "Class 9-10"].includes(stage)) {
    sections.splice(3, 2, "build", "experiments");
  }
  if (["Postgraduate", "PhD"].includes(stage)) {
    sections.push("research");
  }

  return {
    stage,
    interests,
    navPriorities: profile?.navPriorities?.length
      ? profile.navPriorities
      : ["discover", "planner", "learn", "build", "opportunities", "guides"],
    visibleSections: profile?.visibleSections?.length ? profile.visibleSections : sections,
    layoutPreference: profile?.layoutPreference || "comfortable",
    visualIntensity: profile?.visualIntensity || "standard",
    motionPreference: profile?.motionPreference || "full",
    theme: profile?.theme || "system",
    accentColor: profile?.accentColor || "#176b3a",
    personalizationEnabled: profile?.personalizationEnabled !== false,
    aiSuggestionsEnabled: profile?.aiSuggestionsEnabled === true,
    hasPrimaryGoal,
  };
}

export async function getOrCreateExperienceProfile(student) {
  let profile = await ExperienceProfile.findOne({ student: student._id });
  if (!profile) {
    profile = await ExperienceProfile.create({
      student: student._id,
      interests: student.preferences?.interests || [],
      strengths: student.preferences?.strengths || [],
      learningPreferences: student.preferences?.learningStyle
        ? [student.preferences.learningStyle]
        : [],
    });
  }
  const goals = await StudentGoal.find({
    student: student._id,
    status: "ACTIVE",
  }).lean();
  return {
    profile,
    config: deriveExperienceConfig(student, profile, goals),
  };
}

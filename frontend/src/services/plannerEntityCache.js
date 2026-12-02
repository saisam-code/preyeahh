import api, { getAccessToken } from "./api.js";

const EMPTY_SNAPSHOT = Object.freeze({ goals: null, projects: null });
let snapshot = EMPTY_SNAPSHOT;
let tokenScope = null;
let goalsRequest = null;
let projectsRequest = null;
const listeners = new Set();
const plannerUpdateListeners = new Set();

function resetForCurrentToken() {
  const token = getAccessToken();
  if (token === tokenScope) return;
  tokenScope = token;
  snapshot = EMPTY_SNAPSHOT;
  goalsRequest = null;
  projectsRequest = null;
}

function publish() {
  for (const listener of listeners) listener();
}

export function subscribePlannerEntities(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getPlannerEntitySnapshot() {
  resetForCurrentToken();
  return snapshot;
}

function setPlannerEntities(patch) {
  resetForCurrentToken();
  snapshot = { ...snapshot, ...patch };
  publish();
}

export async function getCachedStudentGoals() {
  resetForCurrentToken();
  if (snapshot.goals !== null) return snapshot.goals;
  if (!goalsRequest) {
    goalsRequest = api.get("/students/goals")
      .then(({ data }) => {
        const goals = data.data || [];
        setPlannerEntities({ goals });
        return goals;
      })
      .finally(() => { goalsRequest = null; });
  }
  return goalsRequest;
}

export async function saveStudentGoal(payload) {
  resetForCurrentToken();
  const { data } = await api.post("/students/goals", payload);
  const savedGoal = data.data;
  const goals = snapshot.goals || [];
  const index = goals.findIndex((goal) => goal._id === savedGoal._id);
  setPlannerEntities({
    goals: index < 0
      ? [...goals, savedGoal]
      : goals.map((goal, itemIndex) => itemIndex === index ? savedGoal : goal),
  });
  return savedGoal;
}

export async function getCachedStudentProjects() {
  resetForCurrentToken();
  if (snapshot.projects !== null) return snapshot.projects;
  if (!projectsRequest) {
    projectsRequest = api.get("/development/projects")
      .then(({ data }) => {
        const projects = data.data || [];
        setPlannerEntities({ projects });
        return projects;
      })
      .finally(() => { projectsRequest = null; });
  }
  return projectsRequest;
}

export async function saveStudentProject(payload) {
  resetForCurrentToken();
  const { data } = await api.post("/development/projects", payload);
  const savedProject = data.data;
  const projects = snapshot.projects || [];
  setPlannerEntities({
    projects: [savedProject, ...projects.filter((project) => project._id !== savedProject._id)],
  });
  return savedProject;
}

export function subscribePlannerUpdates(listener) {
  plannerUpdateListeners.add(listener);
  return () => plannerUpdateListeners.delete(listener);
}

export function notifyPlannerUpdated(kind) {
  for (const listener of plannerUpdateListeners) listener(kind);
}

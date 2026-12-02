/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import toast from "react-hot-toast";
import { TASK_CATEGORIES } from "../constants/educationStages.js";
import { addPlannerTask, addExamDeadline, addPlannerMilestone } from "../services/plannerService.js";
import { changeStudentGoal } from "../services/studentService.js";
import { addStudentProject } from "../services/studentDevelopmentService.js";
import { startExperiment } from "../services/careerIntelligenceService.js";
import {
  getCachedStudentGoals,
  getCachedStudentProjects,
  getPlannerEntitySnapshot,
  notifyPlannerUpdated,
  subscribePlannerEntities,
} from "../services/plannerEntityCache.js";
import { toStudentGoalPayload } from "../pages/PersonalCareerPlanner.logic.js";

const QuickAddContext = createContext(null);
const ADD_TYPES = [
  ["activity", "Activity"],
  ["goal", "Career goal"],
  ["project", "Project"],
  ["deadline", "Deadline"],
  ["milestone", "Milestone"],
  ["experiment", "Experiment"],
];
const PROJECT_TYPES = ["Personal", "Academic", "Career Experiment", "Technical", "Creative", "Competition", "Internship"];
const MILESTONE_HORIZONS = ["Next Milestone", "3 Months", "6 Months", "1 Year", "3 Years", "Long-term Target"];
const DEADLINE_CATEGORIES = ["University Exam", "Competitive Exam", "Entrance Exam", "Certification", "Internship Deadline", "Scholarship"];

const initialDraft = () => ({
  title: "",
  description: "",
  category: TASK_CATEGORIES[0],
  priority: "Medium",
  date: new Date().toISOString().slice(0, 10),
  duration: 45,
  goalType: "EXPLORING",
  careerRelevance: "",
  skillsUsed: "",
  projectType: "Personal",
  liveUrl: "",
  repoUrl: "",
  isPublicOnPortfolio: false,
  deadlineCategory: "University Exam",
  timeHorizon: "Next Milestone",
  careerDomain: "",
});

export function usePlannerEntities() {
  const snapshot = useSyncExternalStore(
    subscribePlannerEntities,
    getPlannerEntitySnapshot,
    getPlannerEntitySnapshot
  );
  return snapshot;
}

export function useQuickAdd() {
  const context = useContext(QuickAddContext);
  if (!context) throw new Error("useQuickAdd must be used within QuickAddProvider");
  return context;
}

export function QuickAddProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState("activity");
  const [draft, setDraft] = useState(initialDraft);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([getCachedStudentGoals(), getCachedStudentProjects()]).catch(() => {});
  }, []);

  const openQuickAdd = useCallback((initialType = "activity") => {
    setType(ADD_TYPES.some(([value]) => value === initialType) ? initialType : "activity");
    setDraft(initialDraft());
    setIsOpen(true);
  }, []);

  const closeQuickAdd = useCallback(() => setIsOpen(false), []);
  const updateDraft = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const title = draft.title.trim();
    if (!title) {
      toast.error("A title is required");
      return;
    }

    setSaving(true);
    try {
      if (type === "activity") {
        await addPlannerTask({
          title,
          category: draft.category,
          priority: draft.priority,
          scheduledDate: draft.date,
          durationMinutes: Number(draft.duration),
        });
      } else if (type === "goal") {
        await changeStudentGoal(toStudentGoalPayload({ title, goalType: draft.goalType }));
      } else if (type === "project") {
        await addStudentProject({
          title,
          description: draft.description.trim(),
          careerRelevance: draft.careerRelevance.trim(),
          skillsUsed: draft.skillsUsed.split(",").map((skill) => skill.trim()).filter(Boolean),
          projectType: draft.projectType,
          liveUrl: draft.liveUrl.trim(),
          repoUrl: draft.repoUrl.trim(),
          isPublicOnPortfolio: draft.isPublicOnPortfolio,
        });
      } else if (type === "deadline") {
        if (!draft.date) throw new Error("Choose a deadline date");
        await addExamDeadline({ title, category: draft.deadlineCategory, date: draft.date });
      } else if (type === "milestone") {
        await addPlannerMilestone({
          title,
          description: draft.description.trim(),
          timeHorizon: draft.timeHorizon,
          targetDate: draft.date || undefined,
        });
      } else {
        await startExperiment({ experimentTitle: title, careerDomain: draft.careerDomain.trim() });
      }

      notifyPlannerUpdated(type);
      toast.success(`${ADD_TYPES.find(([value]) => value === type)?.[1] || "Item"} added`);
      setIsOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Could not save this item");
    } finally {
      setSaving(false);
    }
  };

  const value = useMemo(() => ({ openQuickAdd, closeQuickAdd }), [openQuickAdd, closeQuickAdd]);

  return (
    <QuickAddContext.Provider value={value}>
      {children}
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => openQuickAdd()}
        aria-label="Quick Add"
        style={{ position: "fixed", right: "1.5rem", bottom: "1.5rem", zIndex: 1050, boxShadow: "0 6px 20px rgba(0,0,0,.2)" }}
      >
        + Quick Add
      </button>
      {isOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) closeQuickAdd();
        }}>
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="quick-add-title" style={{ maxWidth: 560, padding: "1.5rem" }}>
            <h3 id="quick-add-title" style={{ margin: "0 0 1rem" }}>Quick Add</h3>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="quick-add-type">What would you like to add?</label>
                <select id="quick-add-type" value={type} onChange={(event) => setType(event.target.value)}>
                  {ADD_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="quick-add-title-input">{type === "activity" ? "Activity title" : type === "goal" ? "Goal title" : type === "project" ? "Project title" : type === "deadline" ? "Deadline title" : type === "milestone" ? "Milestone title" : "Experiment title"}</label>
                <input id="quick-add-title-input" autoFocus value={draft.title} onChange={(event) => updateDraft("title", event.target.value)} required />
              </div>

              {type === "activity" && (
                <>
                  <div className="form-row">
                    <div className="form-group"><label>Category</label><select value={draft.category} onChange={(event) => updateDraft("category", event.target.value)}>{TASK_CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></div>
                    <div className="form-group"><label>Priority</label><select value={draft.priority} onChange={(event) => updateDraft("priority", event.target.value)}>{["High", "Medium", "Low"].map((item) => <option key={item}>{item}</option>)}</select></div>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label>Date</label><input type="date" value={draft.date} onChange={(event) => updateDraft("date", event.target.value)} required /></div>
                    <div className="form-group"><label>Duration (minutes)</label><input type="number" min="15" max="240" value={draft.duration} onChange={(event) => updateDraft("duration", event.target.value)} /></div>
                  </div>
                </>
              )}
              {type === "goal" && (
                <div className="form-row">
                  <div className="form-group"><label>Goal type</label><select value={draft.goalType} onChange={(event) => updateDraft("goalType", event.target.value)}><option value="PRIMARY">Primary</option><option value="ALTERNATIVE">Alternative</option><option value="EXPLORING">Exploring</option></select></div>
                </div>
              )}
              {type === "project" && (
                <>
                  <div className="form-group"><label>Description</label><textarea value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} /></div>
                  <div className="form-group"><label>Career relevance</label><input value={draft.careerRelevance} onChange={(event) => updateDraft("careerRelevance", event.target.value)} /></div>
                  <div className="form-row">
                    <div className="form-group"><label>Project type</label><select value={draft.projectType} onChange={(event) => updateDraft("projectType", event.target.value)}>{PROJECT_TYPES.map((item) => <option key={item}>{item}</option>)}</select></div>
                    <div className="form-group"><label>Skills (comma separated)</label><input value={draft.skillsUsed} onChange={(event) => updateDraft("skillsUsed", event.target.value)} /></div>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label>Live URL</label><input type="url" value={draft.liveUrl} onChange={(event) => updateDraft("liveUrl", event.target.value)} /></div>
                    <div className="form-group"><label>Repository URL</label><input type="url" value={draft.repoUrl} onChange={(event) => updateDraft("repoUrl", event.target.value)} /></div>
                  </div>
                  <label style={{ display: "flex", gap: ".5rem", marginBottom: "1rem" }}><input type="checkbox" checked={draft.isPublicOnPortfolio} onChange={(event) => updateDraft("isPublicOnPortfolio", event.target.checked)} /> Public on my portfolio</label>
                </>
              )}
              {type === "deadline" && (
                <div className="form-row">
                  <div className="form-group"><label>Category</label><select value={draft.deadlineCategory} onChange={(event) => updateDraft("deadlineCategory", event.target.value)}>{DEADLINE_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></div>
                  <div className="form-group"><label>Target date</label><input type="date" value={draft.date} onChange={(event) => updateDraft("date", event.target.value)} required /></div>
                </div>
              )}
              {type === "milestone" && (
                <>
                  <div className="form-group"><label>Description</label><textarea value={draft.description} onChange={(event) => updateDraft("description", event.target.value)} /></div>
                  <div className="form-row">
                    <div className="form-group"><label>Time horizon</label><select value={draft.timeHorizon} onChange={(event) => updateDraft("timeHorizon", event.target.value)}>{MILESTONE_HORIZONS.map((item) => <option key={item}>{item}</option>)}</select></div>
                    <div className="form-group"><label>Target date (optional)</label><input type="date" value={draft.date} onChange={(event) => updateDraft("date", event.target.value)} /></div>
                  </div>
                </>
              )}
              {type === "experiment" && <div className="form-group"><label>Career domain (optional)</label><input value={draft.careerDomain} onChange={(event) => updateDraft("careerDomain", event.target.value)} /></div>}

              <div className="modal-actions" style={{ display: "flex", justifyContent: "flex-end", gap: ".5rem" }}>
                <button type="button" className="btn btn-outline" onClick={closeQuickAdd} disabled={saving}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </QuickAddContext.Provider>
  );
}

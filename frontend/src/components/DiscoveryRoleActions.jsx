import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { generateRoadmap } from "../services/aiRoadmapService.js";
import { changeStudentGoal } from "../services/studentService.js";
import { buildDiscoveryActionUrl } from "../utils/discoveryNavigation.js";

const ACTIONS = [
  ["compare", "Compare"],
  ["switch", "Explore a switch"],
  ["experiments", "Try an experiment"],
  ["financial", "Plan finances"],
];

export default function DiscoveryRoleActions({ roleId, roleTitle, search = "" }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  const requireStudent = () => {
    if (user?.role === "student") return true;
    navigate("/login", {
      state: { from: { pathname: location.pathname, search: location.search } },
    });
    return false;
  };

  const addToGoals = async () => {
    if (!requireStudent() || busy) return;
    setBusy("goal");
    setMessage("");
    try {
      await changeStudentGoal({
        goalTitle: roleTitle,
        roleId,
        type: "EXPLORING",
        status: "ACTIVE",
        origin: "DISCOVERY",
      });
      setMessage("Added to your goals.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not add this role to your goals.");
    } finally {
      setBusy("");
    }
  };

  const createRoadmap = async () => {
    if (!requireStudent() || busy) return;
    setBusy("roadmap");
    setMessage("");
    try {
      const roadmap = await generateRoadmap({ roleId });
      navigate("/study/roadmaps", { state: { roadmapId: roadmap._id || roadmap.id } });
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not create a roadmap for this role.");
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <div className="discovery-role-actions" aria-label="Career actions">
        {ACTIONS.map(([action, label]) => (
          <Link key={action} to={buildDiscoveryActionUrl(action, roleId, search)}>
            {label}
          </Link>
        ))}
        <button type="button" onClick={addToGoals} disabled={busy !== ""}>
          {busy === "goal" ? "Saving goal…" : "Add to goals"}
        </button>
        <button type="button" onClick={createRoadmap} disabled={busy !== ""}>
          {busy === "roadmap" ? "Creating roadmap…" : "Create roadmap"}
        </button>
        <Link to={`${buildDiscoveryActionUrl("role", roleId, search)}#guides`}>Find a guide</Link>
        <Link to={buildDiscoveryActionUrl("experiments", roleId, search)}>Start experiment task</Link>
      </div>
      {message && <p className="discovery-status" role="status">{message}</p>}
    </>
  );
}

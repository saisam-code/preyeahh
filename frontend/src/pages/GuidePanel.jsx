import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaUsers, FaBullseye, FaCompass, FaBookOpen, FaEnvelope, FaUser, FaComments } from "react-icons/fa6";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchGuideOverview } from "../services/guideService.js";
import AdminRoles from "../components/admin/AdminRoles.jsx";
import AdminGuidance from "../components/admin/AdminGuidance.jsx";
import AdminRequests from "../components/admin/AdminRequests.jsx";
import GuideResources from "../components/admin/GuideResources.jsx";
import MentorshipInbox from "../components/MentorshipInbox.jsx";

const SECTION_PATHS = {
  overview: "/guide/overview",
  students: "/guide/students",
  mentorship: "/guide/mentorship",
  sessions: "/guide/sessions",
  content: "/guide/content",
  requests: "/guide/requests",
  profile: "/guide/profile",
  settings: "/guide/settings",
};

const SECTION_LABELS = {
  overview: "Overview",
  students: "Students",
  mentorship: "Mentorship",
  sessions: "Sessions",
  content: "Content",
  requests: "Requests",
  profile: "Profile",
  settings: "Settings",
};

export default function GuidePanel({ section = "overview" }) {
  const { user, initialized } = useAuth();
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const needsOverview = ["overview", "students", "content", "profile", "settings"].includes(section);

  useEffect(() => {
    if (!needsOverview) return undefined;
    if (!initialized || !user || user.role !== "guide") return;
    let active = true;
    setOverviewLoading(true);
    fetchGuideOverview()
      .then((data) => { if (active) setOverview(data); })
      .catch(() => { if (active) setOverview(null); })
      .finally(() => { if (active) setOverviewLoading(false); });
    return () => { active = false; };
  }, [initialized, user, needsOverview]);

  if (!initialized || !user || user.role !== "guide") return null;

  const jumpTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const navigateSection = (nextSection) => navigate(SECTION_PATHS[nextSection] || SECTION_PATHS.overview);

  return (
    <div className="dashboard-shell">
      <div className="dashboard-hero">
        <div>
          <div className="dashboard-role-badge">Guide Workspace</div>
          <h1>{SECTION_LABELS[section] || SECTION_LABELS.overview}{user.branch ? <> · <span>{user.branch}</span></> : null}</h1>
        </div>
        <p>Guide visibility follows assigned roles, mentorship conversations, and active institution membership—not branch labels.</p>
      </div>

      <div className="guide-dashboard-layout">
        <nav className="guide-dashboard-nav" aria-label="Guide dashboard sections">
          <button type="button" className={section === "overview" ? "active" : ""} aria-current={section === "overview" ? "page" : undefined} onClick={() => navigateSection("overview")}>
            <FaCompass /> Overview
          </button>
          <button type="button" className={section === "students" ? "active" : ""} aria-current={section === "students" ? "page" : undefined} onClick={() => navigateSection("students")}>
            <FaUsers /> Students
          </button>
          <button type="button" className={section === "mentorship" ? "active" : ""} aria-current={section === "mentorship" ? "page" : undefined} onClick={() => navigateSection("mentorship")}>
            <FaComments /> Mentorship
          </button>
          <button type="button" className={section === "content" ? "active" : ""} aria-current={section === "content" ? "page" : undefined} onClick={() => navigateSection("content")}>
            <FaBookOpen /> Content
          </button>
          <button type="button" className={section === "requests" ? "active" : ""} aria-current={section === "requests" ? "page" : undefined} onClick={() => navigateSection("requests")}>
            <FaEnvelope /> Role Requests
          </button>
        </nav>
        <div className="guide-dashboard-content">

      {needsOverview && overviewLoading && <div className="empty"><p>Loading your assigned students and content…</p></div>}
      {needsOverview && !overviewLoading && !overview && <div className="empty"><p>Could not load your guide workspace. Refresh or sign in again.</p></div>}

      {section === "overview" && overview && (
        <>
          <div className="dashboard-grid" style={{ marginBottom: "1.5rem" }}>
            <button type="button" className="dashboard-card dashboard-card--highlight" onClick={() => navigateSection("students")}>
              <div className="dashboard-card-icon"><FaUsers /></div>
              <div><h3>{overview.totalLinkedStudents}</h3><p>Linked students</p></div>
            </button>
            <button type="button" className="dashboard-card" onClick={() => navigateSection("content")}>
              <div className="dashboard-card-icon"><FaCompass /></div>
              <div><h3>{overview.totalRoles}</h3><p>Assigned role entries</p></div>
            </button>
            <button type="button" className="dashboard-card" onClick={() => navigateSection("content")}>
              <div className="dashboard-card-icon"><FaBookOpen /></div>
              <div><h3>{overview.totalGuidance}</h3><p>Guidance entries</p></div>
            </button>
            <button type="button" className="dashboard-card" onClick={() => navigateSection("mentorship")}>
              <div className="dashboard-card-icon"><FaComments /></div>
              <div><h3>Open inbox</h3><p>Mentorship conversations</p></div>
            </button>
          </div>
          <div className="dashboard-grid">
            <button type="button" className="btn btn-outline" onClick={() => navigateSection("students")}>View linked students</button>
            <button type="button" className="btn btn-outline" onClick={() => navigateSection("requests")}>Review role requests</button>
            <button type="button" className="btn btn-outline" onClick={() => navigateSection("sessions")}>View sessions</button>
          </div>
        </>
      )}

      {section === "students" && overview && (
        <>
          <div className="dashboard-grid" style={{ marginBottom: "1.5rem" }}>
            <button type="button" className="dashboard-card dashboard-card--highlight" onClick={() => jumpTo("guide-students")}>
              <div className="dashboard-card-icon"><FaUsers /></div>
              <div><h3>{overview.totalLinkedStudents}</h3><p>Students linked to you</p></div>
            </button>
            <button type="button" className="dashboard-card" onClick={() => jumpTo("guide-students")}>
              <div className="dashboard-card-icon"><FaEnvelope /></div>
              <div><h3>{overview.totalContactSharedStudents}</h3><p>Students sharing email</p></div>
            </button>
            <button type="button" className="dashboard-card" onClick={() => jumpTo("guide-students")}>
              <div className="dashboard-card-icon"><FaUser /></div>
              <div><h3>{overview.totalProfileSharedStudents}</h3><p>Students sharing profile and progress</p></div>
            </button>
          </div>
        <section id="guide-students" style={{ marginBottom: "2rem", scrollMarginTop: "5rem" }}>
          <div className="admin-header">
            <h2>Students linked through roles, mentorship or institution membership</h2>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span style={{ color: "var(--text-muted)", fontSize: "var(--font-size-sm)" }}>{overview.students?.length || 0} tracked</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate("/chat?mode=mentor")}><FaComments /> Open chat</button>
            </div>
          </div>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Current</th>
                <th>Target</th>
                <th>Interests</th>
                <th>Progress snapshot</th>
              </tr>
            </thead>
            <tbody>
              {overview.students?.map((student) => (
                <tr key={student.id}>
                  <td>
                    <strong>{student.name}</strong>
                    {student.profile && (
                      <details style={{ marginTop: "0.35rem", fontSize: "var(--font-size-xs)", color: "var(--text-muted)" }}>
                        <summary style={{ cursor: "pointer" }}>Profile basics</summary>
                        <div style={{ marginTop: "0.35rem" }}>
                          <p>Skills: {student.profile.skills?.join(", ") || "Not listed"}</p>
                          <p>Goals: {student.profile.goals?.join(", ") || "Not listed"}</p>
                          <p>Interests: {student.profile.interests?.join(", ") || "Not listed"}</p>
                          <p>Level: {student.profile.experienceLevel || "Not listed"} · Style: {student.profile.learningStyle || "Not listed"}</p>
                        </div>
                      </details>
                    )}
                  </td>
                  <td>{student.contactShared ? <a href={`mailto:${student.email}`}><FaEnvelope /> {student.email}</a> : <span style={{ color: "var(--text-muted)" }}>Not shared</span>}</td>
                  <td>{student.profile?.currentRole || <span style={{ color: "var(--text-muted)" }}>Not shared</span>}</td>
                  <td>{student.profile?.targetRole || <span style={{ color: "var(--text-muted)" }}>Not shared</span>}</td>
                  <td>{student.interests.length ? student.interests.map((item) => item.role).join(", ") : "No tracked interests"}</td>
                  <td>{student.trackRecord ? `${student.trackRecord.completedRoadmapTopics}/${student.trackRecord.totalRoadmapTopics} roadmap topics · ${student.trackRecord.completedQuizzes} completed quizzes · ${student.trackRecord.averageQuizScore ?? "—"}% average` : <span style={{ color: "var(--text-muted)" }}>Not shared</span>}</td>
                </tr>
              ))}
              {!overview.students?.length && <tr><td colSpan={6} style={{ textAlign: "center", color: "var(--muted)" }}>No students are linked to your assigned roles, mentorship conversations or active institution membership yet.</td></tr>}
            </tbody>
          </table>
        </section>
        </>
      )}

      {section === "content" && overview && (
        <>
          <section id="guide-duties" className="dashboard-grid" style={{ marginBottom: "1.5rem", scrollMarginTop: "5rem" }}>
            <button type="button" className="dashboard-card dashboard-card--highlight" onClick={() => jumpTo("guide-roles")}>
              <div className="dashboard-card-icon"><FaCompass /></div>
              <div><h3>{overview.totalRoles}</h3><p>Role entries</p></div>
            </button>
            <button type="button" className="dashboard-card" onClick={() => jumpTo("guide-guidance")}>
              <div className="dashboard-card-icon"><FaBookOpen /></div>
              <div><h3>{overview.totalGuidance}</h3><p>Guidance entries</p></div>
            </button>
            <button type="button" className="dashboard-card" onClick={() => jumpTo("guide-opportunities")}>
              <div className="dashboard-card-icon"><FaBullseye /></div>
              <div><h3>{overview.totalOpportunities}</h3><p>Domain opportunities</p></div>
            </button>
          </section>
          <div style={{ display: "grid", gap: "2rem" }}>
            <section id="guide-roles" style={{ scrollMarginTop: "5rem" }}><AdminRoles guideMode /></section>
            <section id="guide-guidance" style={{ scrollMarginTop: "5rem" }}><AdminGuidance currentUserId={user.id} guideMode assignedRoles={overview.roles || []} /></section>
            <section id="guide-resources" style={{ scrollMarginTop: "5rem" }}><GuideResources roles={overview.roles || []} /></section>
            <section id="guide-opportunities" style={{ scrollMarginTop: "5rem" }}>
              <h2>Shared exams and opportunities</h2>
              <p>{overview.totalOpportunities} entries are available in your assigned career domain. This catalog is managed by administrators.</p>
            </section>
          </div>
        </>
      )}

      {section === "requests" && (
        <section id="guide-requests" style={{ scrollMarginTop: "5rem" }}>
          <AdminRequests guideMode />
        </section>
      )}
      {section === "mentorship" && <MentorshipInbox mode="guide" />}
      {section === "sessions" && (
        <section className="empty">
          <h2>Mentorship sessions</h2>
          <p>Use your mentorship inbox to continue conversations and arrange session times directly with linked students.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigateSection("mentorship")}><FaComments /> Open mentorship inbox</button>
          <button type="button" className="btn btn-outline" onClick={() => navigate("/chat?mode=mentor")}>Open mentor chat</button>
        </section>
      )}
      {section === "profile" && overview && (
        <section className="admin-section">
          <h2>Guide profile</h2>
          <dl>
            <dt>Name</dt><dd>{user.name || "Not provided"}</dd>
            <dt>Email</dt><dd>{user.email || "Not provided"}</dd>
            <dt>Branch (display only)</dt><dd>{user.branch || "Not provided"}</dd>
            <dt>Assigned roles</dt><dd>{(overview.roles || []).map((role) => role.title || role.name).join(", ") || "No roles assigned"}</dd>
          </dl>
        </section>
      )}
      {section === "settings" && overview && (
        <section className="empty">
          <h2>Guide workspace settings</h2>
          <p>Guide profile details and role access are managed by your institution administrator. Branch is display metadata and does not determine student or content access.</p>
          <p>You currently have {(overview.roles || []).length} assigned role{(overview.roles || []).length === 1 ? "" : "s"}.</p>
          <button type="button" className="btn btn-outline" onClick={() => navigateSection("profile")}>View profile</button>
        </section>
      )}
        </div>
      </div>
    </div>
  );
}

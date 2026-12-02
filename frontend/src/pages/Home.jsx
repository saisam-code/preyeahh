import { createElement, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaArrowRight,
  FaBookOpen,
  FaCompass,
  FaBuildingColumns,
  FaChalkboardUser,
  FaGraduationCap,
  FaMap,
  FaUsers,
} from "react-icons/fa6";
import { useAuth } from "../context/AuthContext.jsx";
import preyeahhLogo from "../assets/preyeahh-logo.png";

const DISCOVERY_STEPS = [
  {
    icon: FaCompass,
    title: "Explore",
    description: "Browse career domains, roles, and specializations before choosing a direction.",
  },
  {
    icon: FaBookOpen,
    title: "Learn",
    description: "Find learning resources and opportunities connected to the paths you want to understand.",
  },
  {
    icon: FaMap,
    title: "Plan",
    description: "Turn an area of interest into practical next steps with tools for your learning journey.",
  },
];

const ECOSYSTEM_ROLES = [
  { title: "Students", description: "Explore options, discover learning resources, and plan next steps.", icon: FaGraduationCap },
  { title: "Families", description: "Support a learner's exploration with shared context and guidance.", icon: FaUsers },
  { title: "Guides", description: "Help learners reflect on interests and plan practical experiments.", icon: FaChalkboardUser },
  { title: "Institutions", description: "Support career discovery and development across a learning community.", icon: FaBuildingColumns },
];

export default function Home() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const destinations = {
      institution: "/institution-portal",
      guide: "/guide-panel",
      parent: "/parent-portal",
      admin: "/admin",
      student: "/dashboard",
    };
    navigate(destinations[user.role] || "/dashboard", { replace: true });
  }, [isAuthenticated, user, navigate]);

  return (
    <div className="landing-page">
      <section className="landing-hero-wrap">
        <div className="landing-hero-content">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">
              <img src={preyeahhLogo} alt="" width="24" height="24" />
              Career exploration for what comes next
            </p>
            <h1>
              Discover what you can become.
              <span> Build a path that feels like yours.</span>
            </h1>
            <p className="landing-lede">
              Explore career directions, learning resources, and practical next steps.
              Start with curiosity; make choices as you learn.
            </p>
            <div className="landing-actions">
              <Link to="/career-wheel" className="btn btn-primary">
                Explore the career wheel <FaArrowRight aria-hidden="true" />
              </Link>
              <Link to="/get-started" className="btn btn-outline">Get started</Link>
            </div>
            <p className="landing-note">The public career wheel is open to everyone—no account required.</p>
          </div>
          <aside className="landing-hero-card" aria-label="A flexible way to explore">
            <div className="landing-card-icon"><FaGraduationCap aria-hidden="true" /></div>
            <p className="landing-card-kicker">Explore first</p>
            <h2>There is more than one way forward.</h2>
            <p>Compare areas, ask questions, and keep an open mind while you discover what interests you.</p>
            <Link to="/about">How PREYEAHH works <FaArrowRight aria-hidden="true" /></Link>
          </aside>
        </div>
      </section>

      <div className="landing-content">
        <section className="landing-section" aria-labelledby="landing-steps-title">
          <div className="landing-section-heading">
            <p className="landing-eyebrow">A useful place to begin</p>
            <h2 id="landing-steps-title">Explore, learn, and plan at your own pace.</h2>
            <p>Start broad, find questions worth asking, then decide what to explore next.</p>
          </div>
          <div className="landing-step-grid">
            {DISCOVERY_STEPS.map((step, index) => (
              <article className="landing-step-card" key={step.title}>
                <span className="landing-step-number">0{index + 1}</span>
                <span className="landing-card-icon">{createElement(step.icon, { "aria-hidden": true })}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-section landing-roles" aria-labelledby="landing-roles-title">
          <div className="landing-section-heading">
            <p className="landing-eyebrow">A shared journey</p>
            <h2 id="landing-roles-title">A place for learners and the people around them.</h2>
            <p>Career exploration can involve more than one perspective. PREYEAHH brings the journey into one platform.</p>
          </div>
          <div className="landing-role-grid">
            {ECOSYSTEM_ROLES.map((role) => (
              <article className="landing-role-card" key={role.title}>
                {createElement(role.icon, { "aria-hidden": true })}
                <h3>{role.title}</h3>
                <p>{role.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-final-cta">
          <div>
            <p className="landing-eyebrow">Your next step starts with a question</p>
            <h2>Explore a career direction today.</h2>
            <p>Use the public wheel to browse domains and career paths, then decide where to go from there.</p>
          </div>
          <Link to="/career-wheel" className="btn btn-primary">Open career wheel <FaArrowRight aria-hidden="true" /></Link>
        </section>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import DataKindBadge from "./DataKindBadge.jsx";
import VerificationBadge from "./VerificationBadge.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchExploreOpportunities } from "../services/exploreService.js";
import { getCareerReality, startExperiment } from "../services/careerIntelligenceService.js";
import { listRoleMentors } from "../services/mentorshipService.js";
import DiscoveryRoleActions from "./DiscoveryRoleActions.jsx";
import { getCareerRoleFacts } from "../utils/careerRoleFacts.js";

const EMPTY_STATE = "No verified data recorded yet.";
const EMPTY_REALITY = Object.freeze({});
const EMPTY_GUIDANCE = Object.freeze({});

function Section({ id, title, children, empty = false, emptyText = EMPTY_STATE }) {
  return (
    <section id={id} className="discovery-role-section" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>{title}</h3>
      {empty ? <p className="discovery-empty">{emptyText}</p> : children}
    </section>
  );
}

function Fact({ label, fact }) {
  const value = typeof fact === "string" ? fact : fact?.value;
  if (!value) return null;
  const kind = typeof fact === "string" ? "UNVERIFIED" : fact.kind || "UNVERIFIED";
  const source = typeof fact === "object" ? fact.source : "";
  return (
    <li>
      <strong>{label}:</strong> {value} <DataKindBadge kind={kind} />
      {source && <small>Source recorded: {source}</small>}
    </li>
  );
}

function TextList({ items }) {
  const values = (items || []).filter((item) => typeof item === "string" && item.trim());
  if (!values.length) return null;
  return <ul>{values.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>;
}

function formatAmount(value, currency) {
  return `${currency || "INR"} ${Number(value).toLocaleString("en-IN")}`;
}

function uniqueSources(role, reality, catalogRecords = [], guidance = {}) {
  const sources = [];
  const add = (name, url) => {
    if (!name && !url) return;
    const key = `${name || ""}|${url || ""}`;
    if (!sources.some((source) => source.key === key)) sources.push({ key, name: name || url, url });
  };
  add(role.verification?.sourceName, role.verification?.sourceUrl);
  add(reality.verification?.sourceName, reality.verification?.sourceUrl);
  for (const fact of [
    reality.salaryRange?.starting,
    reality.salaryRange?.mid,
    reality.salaryRange?.experienced,
    reality.demandLevel,
    reality.competitionLevel,
  ]) {
    if (fact?.source) add(fact.source, /^https?:\/\//i.test(fact.source) ? fact.source : "");
  }
  for (const resource of guidance.resources || []) {
    const [name, url] = String(resource).split("|", 2);
    add(name || url, /^https?:\/\//i.test(url || "") ? url : "");
  }
  for (const record of catalogRecords) add(record.sourceName, record.sourceUrl);
  return sources;
}

export default function DiscoveryRoleDetail({ role, search = "", backHref = "" }) {
  const { user } = useAuth();
  const location = useLocation();
  const [realityDetails, setRealityDetails] = useState(null);
  const [exams, setExams] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [guides, setGuides] = useState([]);
  const [examError, setExamError] = useState("");
  const [opportunityError, setOpportunityError] = useState("");
  const [realityError, setRealityError] = useState("");
  const [guideError, setGuideError] = useState("");
  const [loading, setLoading] = useState(true);
  const [guideLoading, setGuideLoading] = useState(false);
  const [experimentBusy, setExperimentBusy] = useState("");
  const [experimentMessage, setExperimentMessage] = useState("");

  const roleId = String(role._id);
  useEffect(() => {
    if (location.hash === "#guides") {
      document.getElementById("guides")?.scrollIntoView({ block: "start" });
    }
  }, [location.hash, roleId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setRealityDetails(null);
    setExams([]);
    setOpportunities([]);
    setRealityError("");
    setExamError("");
    setOpportunityError("");
    Promise.all([
      getCareerReality(roleId).catch(() => null),
      fetchExploreOpportunities({ role: roleId, kind: "EXAM", limit: 50 }).catch(() => null),
      fetchExploreOpportunities({ role: roleId, kind: "OPPORTUNITY", limit: 50 }).catch(() => null),
    ]).then(([reality, examResult, opportunityResult]) => {
      if (!active) return;
      setRealityDetails(reality);
      setExams(examResult?.data || []);
      setOpportunities(opportunityResult?.data || []);
      if (!reality) setRealityError("Recorded career details could not be loaded; showing available role catalog fields.");
      if (!examResult) setExamError("Exam catalog endpoint is unavailable right now.");
      if (!opportunityResult) setOpportunityError("Opportunity catalog endpoint is unavailable right now.");
    }).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [roleId]);

  useEffect(() => {
    let active = true;
    if (user?.role !== "student") {
      setGuides([]);
      setGuideError("");
      setGuideLoading(false);
      return undefined;
    }
    setGuides([]);
    setGuideLoading(true);
    setGuideError("");
    listRoleMentors(roleId)
      .then((items) => active && setGuides(items || []))
      .catch(() => {
        if (active) {
          setGuides([]);
          setGuideError("Role guide search endpoint is unavailable right now.");
        }
      })
      .finally(() => active && setGuideLoading(false));
    return () => { active = false; };
  }, [roleId, user?.role]);

  const details = realityDetails || role;
  const reality = details.reality || EMPTY_REALITY;
  const recordedGuidance = details.guidance || role.guidance || EMPTY_GUIDANCE;
  const roleVerified = role.verification?.status === "VERIFIED";
  const guidance = roleVerified ? recordedGuidance : EMPTY_GUIDANCE;
  const verifiedDescription = roleVerified ? role.description : "";
  const educationStages = roleVerified ? role.educationStages || [] : [];
  const verifiedExams = exams.filter((exam) => exam.verificationStatus === "VERIFIED");
  const verifiedOpportunities = opportunities.filter((item) => item.verificationStatus === "VERIFIED");
  const sources = uniqueSources(role, reality, [...verifiedExams, ...verifiedOpportunities], recordedGuidance);
  const experiments = roleVerified ? details.experiments || role.experiments || [] : [];
  const careerFacts = getCareerRoleFacts(reality);
  const incomeFacts = careerFacts.filter((fact) => fact.key.endsWith("Income"));
  const demandFacts = careerFacts.filter((fact) => fact.key === "demand" || fact.key === "competition");
  const realityVerified = reality.verification?.status === "VERIFIED";
  const costs = reality.costs || {};
  const dayToDay = realityVerified
    ? [reality.dayToDayReality, reality.industryConditions].filter(Boolean)
    : [];
  const costCurrency = costs.currency || "INR";
  const costItems = [
    ["Education", costs.educationEstimatedMin, costs.educationEstimatedMax],
    ["Training or certifications", costs.trainingOrCertificationsMin, costs.trainingOrCertificationsMax],
    ["Equipment or tools", costs.equipmentOrToolsMin, costs.equipmentOrToolsMax],
    ["Exam fees", costs.examFeesMin, costs.examFeesMax],
  ].filter(([, minimum, maximum]) =>
    realityVerified && (Number(minimum) > 0 || Number(maximum) > 0)
  );
  const verifiedRisks = realityVerified ? reality.careerRisks || [] : [];

  const startRoleExperiment = async (experiment) => {
    if (user?.role !== "student") {
      setExperimentMessage("Sign in as a student to start an experiment.");
      return;
    }
    if (experimentBusy) return;
    setExperimentBusy(String(experiment._id || experiment.title));
    setExperimentMessage("");
    try {
      await startExperiment({
        roleId,
        experimentTitle: experiment.title,
        careerDomain: details.domain || role.domainId?.name || "",
      });
      setExperimentMessage("Experiment started. A planner task is created when scheduling succeeds.");
    } catch (error) {
      setExperimentMessage(error.response?.data?.message || "Could not start this experiment.");
    } finally {
      setExperimentBusy("");
    }
  };

  const roleIntent = { id: roleId, title: role.title };
  return (
    <article className="discovery-role-detail" aria-labelledby="discovery-role-title">
      {backHref && <Link to={backHref}>← Back to discovery</Link>}
      <h2 id="discovery-role-title">{role.title}</h2>
      {role.category && <p>Category: {role.category}</p>}
      <VerificationBadge status={role.verification?.status} />
      <DiscoveryRoleActions roleId={roleId} roleTitle={role.title} search={search} />
      {realityError && <p className="discovery-status" role="status">{realityError}</p>}
      {loading && <p className="discovery-status" role="status">Loading recorded details…</p>}

      <Section id="overview" title="Overview" empty={!verifiedDescription}>
        <p>{verifiedDescription}</p>
        {role.domainId?.name && <p>Domain: {role.domainId.name}</p>}
      </Section>
      <Section id="day-to-day" title="Day-to-day" empty={!dayToDay.length}>
        {dayToDay.map((item, index) => <p key={`${index}-${item}`}>{item}</p>)}
        <DataKindBadge kind="VERIFIED" />
      </Section>
      <Section
        id="education-exams"
        title="Education & exams"
        empty={!educationStages.length && !verifiedExams.length && !examError && !loading}
      >
        {educationStages.length > 0 && <p>Recorded education stages: {educationStages.join(", ")}</p>}
        {examError && <p className="discovery-status" role="status">{examError}</p>}
        {verifiedExams.length > 0 && (
          <ul>{verifiedExams.map((exam) => <li key={exam._id}>{exam.title}{exam.category ? ` · ${exam.category}` : ""}</li>)}</ul>
        )}
      </Section>
      <Section id="skills" title="Skills" empty={!guidance.skills?.length}>
        <TextList items={guidance.skills} />
      </Section>
      <Section id="cost" title="Cost" empty={!costItems.length}>
        <ul>{costItems.map(([label, minimum, maximum]) => (
          <li key={label}>
            {label}: {Number(minimum) > 0 ? formatAmount(minimum, costCurrency) : "Not recorded"}–
            {Number(maximum) > 0 ? formatAmount(maximum, costCurrency) : "Not recorded"}
            <DataKindBadge kind="VERIFIED" />
          </li>
        ))}</ul>
        <p>Amounts are taken from the role catalog; review the linked sources before relying on them.</p>
      </Section>
      <Section
        id="income"
        title="Income"
        empty={!incomeFacts.length}
      >
        <ul>{incomeFacts.map((fact) => <Fact key={fact.key} label={fact.label} fact={fact} />)}</ul>
      </Section>
      <Section id="demand" title="Demand/competition" empty={!demandFacts.length}>
        <ul>{demandFacts.map((fact) => <Fact key={fact.key} label={fact.label} fact={fact} />)}</ul>
      </Section>
      <Section id="risks" title="Risks" empty={!verifiedRisks.length}>
        <TextList items={verifiedRisks} />
      </Section>
      <Section id="roadmap" title="Roadmap" empty={!guidance.steps?.length}>
        <TextList items={guidance.steps} />
      </Section>
      <Section id="experiments" title="Experiments" empty={!experiments.length}>
        {experiments.length > 0 && (
          <div className="discovery-result-grid">
            {experiments.map((experiment) => (
              <article className="explore-card" key={experiment._id || experiment.title}>
                <h4>{experiment.title}</h4>
                {experiment.objective && <p>{experiment.objective}</p>}
                {experiment.durationDays && <p>Duration: {experiment.durationDays} days</p>}
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={Boolean(experimentBusy)}
                  onClick={() => startRoleExperiment(experiment)}
                >
                  {experimentBusy === String(experiment._id || experiment.title) ? "Starting…" : "Start experiment task"}
                </button>
              </article>
            ))}
          </div>
        )}
        {experimentMessage && <p className="discovery-status" role="status">{experimentMessage}</p>}
      </Section>
      <Section id="opportunities" title="Opportunities" empty={!verifiedOpportunities.length && !opportunityError && !loading}>
        {opportunityError && <p className="discovery-status" role="status">{opportunityError}</p>}
        {verifiedOpportunities.length > 0 && (
          <ul>{verifiedOpportunities.map((item) => (
            <li key={item._id}>
              {item.title}{item.category ? ` · ${item.category}` : ""}
              {item.deadline && ` · Deadline ${new Date(item.deadline).toLocaleDateString()}`}
              {/^https?:\/\//i.test(item.applyUrl || "") && (
                <> · <a href={item.applyUrl} target="_blank" rel="noreferrer">Open listing</a></>
              )}
            </li>
          ))}</ul>
        )}
      </Section>
      <Section
        id="guides"
        title="Guides"
        empty={!guideLoading && !guideError && !guides.length && user?.role === "student"}
        emptyText="No approved guide is currently assigned to this role."
      >
        {user?.role !== "student" ? (
          <p>Sign in as a student to find guides assigned to this role.</p>
        ) : guideLoading ? (
          <p role="status">Finding assigned guides…</p>
        ) : guideError ? (
          <p className="discovery-status" role="status">{guideError}</p>
        ) : guides.length ? (
          <>
            <ul>{guides.map((guide) => <li key={guide.id}>{guide.name}{guide.bio ? ` — ${guide.bio}` : ""}</li>)}</ul>
            <Link to="/study/chat" state={{ mentorRole: roleIntent }}>Open guide conversations</Link>
          </>
        ) : null}
      </Section>
      <Section id="sources" title="Sources" empty={!sources.length}>
        <ul>{sources.map((source) => (
          <li key={source.key}>
            {source.url
              ? <a href={source.url} target="_blank" rel="noreferrer">{source.name}</a>
              : source.name}
          </li>
        ))}</ul>
      </Section>
    </article>
  );
}

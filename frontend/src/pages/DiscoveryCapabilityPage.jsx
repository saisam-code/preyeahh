import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import DataKindBadge from "../components/DataKindBadge.jsx";
import VerificationBadge from "../components/VerificationBadge.jsx";
import { EDUCATION_STAGES } from "../constants/educationStages.js";
import {
  analyzeCareerSwitch,
  calculateFinancialRoi,
  compareCareers,
  getCareerReality,
  getPublicOutcomes,
  getStudentExperiments,
  startExperiment,
} from "../services/careerIntelligenceService.js";
import { getGovernmentJobBySlug, getGovernmentJobs } from "../services/governmentCareersService.js";
import { fetchExploreRoles } from "../services/exploreService.js";
import { buildDiscoveryActionUrl, parseDiscoveryRoleIds } from "../utils/discoveryNavigation.js";

const PAGE_TITLES = {
  compare: "Compare career paths",
  switch: "Explore a career transition",
  experiments: "Career experiments",
  financial: "Financial planning",
  outcomes: "Public outcomes",
  government: "Government careers",
};

function toRows(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  return [];
}

function readFilter(searchParams, key) {
  return searchParams.get(key) || "";
}

function useUrlField(searchParams, setSearchParams, key) {
  const value = readFilter(searchParams, key);
  const update = (nextValue, replace = true) => {
    const next = new URLSearchParams(searchParams);
    if (nextValue) next.set(key, nextValue);
    else next.delete(key);
    setSearchParams(next, { replace });
  };
  return [value, update];
}

function RolePicker({ roles, value, onChange, label = "Career role" }) {
  return (
    <label className="discovery-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose a role</option>
        {roles.map((role) => (
          <option value={role._id} key={role._id}>{role.title}</option>
        ))}
      </select>
    </label>
  );
}

function CapabilityBreadcrumb({ title, roleId, roleTitle, search }) {
  const roleLink = roleId
    ? buildDiscoveryActionUrl("role", roleId, search)
    : `/discovery${search || ""}`;
  const searchParams = new URLSearchParams(search);
  const domainSlug = searchParams.get("domain") || "";
  searchParams.delete("domain");
  searchParams.delete("role");
  searchParams.delete("roles");
  const domainQuery = searchParams.toString() ? `?${searchParams}` : "";
  return (
    <div className="discovery-breadcrumb" role="navigation" aria-label="Breadcrumb">
      <Link to={`/discovery${search || ""}`}>Discovery</Link>
      {domainSlug && (
        <>
          <span aria-hidden="true">/</span>
          <Link to={`/discovery/domain/${encodeURIComponent(domainSlug)}${domainQuery}`}>{domainSlug}</Link>
        </>
      )}
      <span aria-hidden="true">/</span>
      {roleId ? (
        <>
          <Link to={roleLink}>{roleTitle || "Selected role"}</Link>
          <span aria-hidden="true">/</span>
        </>
      ) : null}
      <span aria-current="page">{title}</span>
    </div>
  );
}

function RoleCards({ roles, selectedIds, onToggle, search }) {
  if (!roles.length) return <p className="discovery-empty">No matching roles are available.</p>;
  return (
    <div className="discovery-role-list">
      {roles.map((role) => (
        <article className="discovery-role-card" key={role._id}>
          <label>
            <input
              type="checkbox"
              checked={selectedIds.includes(String(role._id))}
              onChange={(event) => onToggle(role._id, event.target.checked)}
            />
            <span>
              <strong>{role.title}</strong>
              {role.description && <small>{role.description}</small>}
            </span>
          </label>
          <Link to={buildDiscoveryActionUrl("role", role._id, search)}>View role</Link>
        </article>
      ))}
    </div>
  );
}

function ResultNotice({ error, loading, empty, children }) {
  if (loading) return <p role="status" className="discovery-status">Loading…</p>;
  if (error) return <p role="alert" className="discovery-status">{error}</p>;
  if (empty) return <p className="discovery-empty">{empty}</p>;
  return children;
}

export default function DiscoveryCapabilityPage({ mode }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [roles, setRoles] = useState([]);
  const [rolesTotal, setRolesTotal] = useState(0);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesError, setRolesError] = useState("");
  const [roleReality, setRoleReality] = useState(null);
  const [roleRealityError, setRoleRealityError] = useState("");
  const [outcomes, setOutcomes] = useState([]);
  const [experiments, setExperiments] = useState([]);
  const [governmentJobs, setGovernmentJobs] = useState([]);
  const [governmentJob, setGovernmentJob] = useState(null);
  const [pageError, setPageError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const query = readFilter(searchParams, "q");
  const stage = readFilter(searchParams, "stage");
  const selectedRoleIds = useMemo(() => parseDiscoveryRoleIds(searchParams), [searchParams]);
  const selectedRoleId = readFilter(searchParams, "role");
  const selectedKey = [...new Set([...selectedRoleIds, selectedRoleId].filter(Boolean))].join(",");
  const currentSearch = searchParams.toString();
  const search = currentSearch ? `?${currentSearch}` : "";
  const [currentCareer, setCurrentCareer] = useUrlField(searchParams, setSearchParams, "from");
  const [currentSkills, setCurrentSkills] = useUrlField(searchParams, setSearchParams, "skills");
  const [costMin, setCostMin] = useUrlField(searchParams, setSearchParams, "costMin");
  const [costMax, setCostMax] = useUrlField(searchParams, setSearchParams, "costMax");
  const [salary, setSalary] = useUrlField(searchParams, setSearchParams, "salary");
  const [savingsRate, setSavingsRate] = useUrlField(searchParams, setSearchParams, "savings");

  const setFilter = (key, value, replace = true) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace });
  };

  useEffect(() => {
    if (!["compare", "switch", "financial", "experiments"].includes(mode)) return undefined;
    const controller = new AbortController();
    setRolesLoading(true);
    setRolesError("");
    const listParams = { q: query, stage, limit: 50 };
    Promise.all([
      fetchExploreRoles(listParams, controller.signal),
      ...(selectedKey ? selectedKey.split(",") : []).map((id) =>
        fetchExploreRoles({ role: id, limit: 1 }, controller.signal).catch(() => null)
      ),
    ])
      .then(([list, ...selected]) => {
        const allRows = [
          ...toRows(list),
          ...selected.flatMap((item) => toRows(item)),
        ];
        setRoles([...new Map(allRows.map((role) => [String(role._id), role])).values()]);
        setRolesTotal(list?.pagination?.total ?? toRows(list).length);
      })
      .catch((error) => {
        if (error?.code !== "ERR_CANCELED") setRolesError("Unable to load career roles.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setRolesLoading(false);
      });
    return () => controller.abort();
  }, [mode, query, stage, selectedKey]);

  useEffect(() => {
    if (!["financial", "experiments"].includes(mode) || !selectedRoleId) {
      setRoleReality(null);
      setRoleRealityError("");
      return undefined;
    }
    let active = true;
    setRoleReality(null);
    setRoleRealityError("");
    getCareerReality(selectedRoleId)
      .then((data) => active && setRoleReality(data))
      .catch(() => active && setRoleRealityError("Unable to load this role's recorded details."))
      .finally(() => {});
    return () => { active = false; };
  }, [mode, selectedRoleId]);

  useEffect(() => {
    if (mode !== "outcomes") return undefined;
    let active = true;
    setPageError("");
    getPublicOutcomes()
      .then((data) => active && setOutcomes(toRows(data)))
      .catch(() => active && setPageError("Public outcomes are temporarily unavailable."))
      .finally(() => {});
    return () => { active = false; };
  }, [mode]);

  useEffect(() => {
    if (mode !== "experiments") return undefined;
    let active = true;
    setPageError("");
    getStudentExperiments()
      .then((data) => active && setExperiments(toRows(data)))
      .catch(() => active && setPageError("Unable to load your experiments."))
      .finally(() => {});
    return () => { active = false; };
  }, [mode]);

  useEffect(() => {
    if (mode !== "government") return undefined;
    let active = true;
    setPageError("");
    getGovernmentJobs({ search: query, stage })
      .then((data) => active && setGovernmentJobs(toRows(data)))
      .catch(() => active && setPageError("Government career listings are temporarily unavailable."))
      .finally(() => {});
    return () => { active = false; };
  }, [mode, query, stage]);

  const selectedGovernmentSlug = readFilter(searchParams, "job");
  useEffect(() => {
    if (mode !== "government" || !selectedGovernmentSlug) {
      setGovernmentJob(null);
      return undefined;
    }
    let active = true;
    getGovernmentJobBySlug(selectedGovernmentSlug)
      .then((data) => active && setGovernmentJob(data))
      .catch(() => active && setPageError("This government career profile is unavailable."))
      .finally(() => {});
    return () => { active = false; };
  }, [mode, selectedGovernmentSlug]);

  const toggleComparisonRole = (id, checked) => {
    const nextIds = new Set(selectedRoleIds);
    if (checked) nextIds.add(String(id));
    else nextIds.delete(String(id));
    const params = new URLSearchParams(searchParams);
    params.delete("role");
    params.delete("roles");
    if (nextIds.size) params.set("roles", [...nextIds].join(","));
    setSearchParams(params);
    setResult(null);
  };

  const selectedRole = roles.find((role) => String(role._id) === selectedRoleId);
  const breadcrumbRoleId =
    selectedRoleId || (mode === "compare" && selectedRoleIds.length === 1 ? selectedRoleIds[0] : "");
  const breadcrumbRoleTitle =
    selectedRole?.title ||
    roles.find((role) => String(role._id) === breadcrumbRoleId)?.title ||
    roleReality?.title ||
    "";

  const runCompare = async () => {
    if (selectedRoleIds.length < 2 || busy) return;
    setBusy(true);
    setPageError("");
    try {
      const compared = await compareCareers(selectedRoleIds);
      setResult(compared);
    } catch (error) {
      setPageError(error.response?.data?.message || "Unable to compare the selected roles.");
    } finally {
      setBusy(false);
    }
  };

  const runSwitchAnalysis = async (event) => {
    event.preventDefault();
    if (!selectedRole || !currentCareer.trim() || busy) return;
    setBusy(true);
    setPageError("");
    try {
      const analysis = await analyzeCareerSwitch({
        currentCareer: currentCareer.trim(),
        targetCareer: selectedRole.title,
        currentSkills: currentSkills.split(",").map((skill) => skill.trim()).filter(Boolean),
      });
      setResult(analysis);
    } catch (error) {
      setPageError(error.response?.data?.message || "Career transition analysis is unavailable.");
    } finally {
      setBusy(false);
    }
  };

  const startRoleExperiment = async (template) => {
    if (!roleReality?.roleId || busy) return;
    setBusy(true);
    setPageError("");
    try {
      const created = await startExperiment({
        roleId: roleReality.roleId,
        experimentTitle: template.title,
        careerDomain: roleReality.domain || "",
      });
      setExperiments((current) => [created, ...current]);
    } catch (error) {
      setPageError(error.response?.data?.message || "Unable to start this experiment.");
    } finally {
      setBusy(false);
    }
  };

  const runFinancialCalculation = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setPageError("");
    try {
      const calculation = await calculateFinancialRoi({
        educationCostMin: Number(costMin) || 0,
        educationCostMax: Number(costMax) || 0,
        startingSalary: Number(salary) || 0,
        savingsRatePercent: Number(savingsRate) || 30,
      });
      setResult(calculation);
    } catch (error) {
      setPageError(error.response?.data?.message || "Unable to calculate this scenario.");
    } finally {
      setBusy(false);
    }
  };

  const visibleOutcomes = outcomes.filter((outcome) =>
    [outcome.title, outcome.outcomeType, outcome.organizationOrInstitution, outcome.roleOrDegree]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );

  const roleOptions = roles.length
    ? roles
    : selectedRoleId
      ? [{ _id: selectedRoleId, title: roleReality?.title || "Selected career" }]
      : [];

  return (
    <main className="discovery-capability-page">
      <CapabilityBreadcrumb
        title={PAGE_TITLES[mode]}
        roleId={["financial", "experiments", "switch", "compare"].includes(mode) ? breadcrumbRoleId : ""}
        roleTitle={breadcrumbRoleTitle}
        search={search}
      />
      <header className="page-hero">
        <h1>{PAGE_TITLES[mode]}</h1>
        <p>
          {mode === "compare" && "Select roles to compare their recorded details side by side."}
          {mode === "switch" && "Use your current background and a selected target role to explore a possible transition."}
          {mode === "experiments" && "Review recorded role experiments and start one to test your interest."}
          {mode === "financial" && "Try a user-entered scenario. Results are estimates, not a promise of earnings or repayment."}
          {mode === "outcomes" && "Browse public outcomes shared by learners. No sample testimonials are shown."}
          {mode === "government" && "Browse published government career paths and their recorded eligibility details."}
        </p>
      </header>

      <div className="discovery-capability-nav" aria-label="Discovery capabilities">
        {["compare", "switch", "experiments", "financial", "outcomes", "government"].map((item) => (
          <Link
            key={item}
            className={mode === item ? "active" : ""}
            to={["switch", "experiments", "financial"].includes(item) && selectedRoleIds.length
              ? buildDiscoveryActionUrl(item, selectedRoleIds[0], search)
              : `/discovery/${item}${search}`}
          >
            {PAGE_TITLES[item]}
          </Link>
        ))}
      </div>

      {pageError && <p className="discovery-status" role="alert">{pageError}</p>}

      {mode === "compare" && (
        <section className="discovery-capability-section">
          <div className="discovery-filter-row">
            <label className="discovery-field">
              <span>Search roles</span>
              <input value={query} onChange={(event) => setFilter("q", event.target.value)} />
            </label>
            <label className="discovery-field">
              <span>Education stage</span>
              <select value={stage} onChange={(event) => setFilter("stage", event.target.value)}>
                <option value="">All stages</option>
                {EDUCATION_STAGES.map((value) => <option value={value} key={value}>{value}</option>)}
              </select>
            </label>
          </div>
          <ResultNotice loading={rolesLoading} error={rolesError} empty={!roles.length && "No matching roles are available."}>
            <p className="explore-result-count">
              {rolesTotal} {rolesTotal === 1 ? "role" : "roles"} available · {selectedRoleIds.length} selected
            </p>
            <RoleCards
              roles={roles}
              selectedIds={selectedRoleIds}
              onToggle={toggleComparisonRole}
              search={search}
            />
          </ResultNotice>
          <button type="button" className="btn btn-primary" onClick={runCompare} disabled={selectedRoleIds.length < 2 || busy}>
            {busy ? "Comparing…" : `Compare ${selectedRoleIds.length} selected`}
          </button>
          {result?.roles?.length > 0 && (
            <section className="discovery-result-grid" aria-live="polite">
              {result.roles.map((role) => (
                <article className="explore-card" key={role._id}>
                  <h2>{role.title}</h2>
                  {role.description && <p>{role.description}</p>}
                  {role.educationStages?.length > 0 && <p>Education stages: {role.educationStages.join(", ")}</p>}
                  <VerificationBadge status={role.verification?.status} />
                  <DataKindBadge kind={role.reality?.salaryRange?.starting?.kind || "UNVERIFIED"} />
                  <Link to={buildDiscoveryActionUrl("role", role._id, search)}>View recorded details</Link>
                </article>
              ))}
            </section>
          )}
        </section>
      )}

      {mode === "switch" && (
        <section className="discovery-capability-section">
          <div className="discovery-filter-row">
            <label className="discovery-field">
              <span>Search target roles</span>
              <input value={query} onChange={(event) => setFilter("q", event.target.value)} />
            </label>
            <RolePicker
              roles={roleOptions}
              value={selectedRoleId}
              onChange={(value) => setFilter("role", value, false)}
              label="Target career"
            />
          </div>
          <form className="discovery-form" onSubmit={runSwitchAnalysis}>
            <label className="discovery-field">
              <span>Current career or background</span>
              <input value={currentCareer} onChange={(event) => setCurrentCareer(event.target.value)} required />
            </label>
            <label className="discovery-field">
              <span>Current skills (comma separated)</span>
              <input value={currentSkills} onChange={(event) => setCurrentSkills(event.target.value)} />
            </label>
            <button type="submit" className="btn btn-primary" disabled={!selectedRole || busy}>
              {busy ? "Preparing analysis…" : "Analyze transition"}
            </button>
          </form>
          {result?.analysis && (
            <div className="discovery-generated-result">
              <strong>AI-generated guidance · not verified career facts</strong>
              <p>{result.analysis}</p>
            </div>
          )}
        </section>
      )}

      {mode === "experiments" && (
        <section className="discovery-capability-section">
          <RolePicker
            roles={roleOptions}
            value={selectedRoleId}
            onChange={(value) => setFilter("role", value, false)}
          />
          {roleRealityError && <p role="alert">{roleRealityError}</p>}
          {selectedRoleId && !roleReality && !roleRealityError && <p role="status">Loading recorded experiments…</p>}
          {roleReality && (
            <section aria-label={`Experiment templates for ${roleReality.title}`}>
              <h2>{roleReality.title}: recorded experiment templates</h2>
              {roleReality.experiments?.length ? (
                <div className="discovery-result-grid">
                  {roleReality.experiments.map((template) => (
                    <article className="explore-card" key={template._id || template.title}>
                      <h3>{template.title}</h3>
                      {template.objective && <p>{template.objective}</p>}
                      {template.durationDays && <p>Duration: {template.durationDays} days</p>}
                      <button type="button" className="btn btn-primary" onClick={() => startRoleExperiment(template)} disabled={busy}>
                        Start experiment
                      </button>
                    </article>
                  ))}
                </div>
              ) : <p>No recorded experiment templates for this role yet.</p>}
            </section>
          )}
          <section aria-labelledby="student-experiments-title">
            <h2 id="student-experiments-title">Your started experiments</h2>
            {experiments.length ? (
              <ul className="discovery-record-list">
                {experiments.map((experiment) => (
                  <li key={experiment._id}>
                    <strong>{experiment.experimentTitle}</strong>
                    <span>{String(experiment.status || "").replaceAll("_", " ")}</span>
                  </li>
                ))}
              </ul>
            ) : <p>No experiments started yet.</p>}
          </section>
        </section>
      )}

      {mode === "financial" && (
        <section className="discovery-capability-section">
          <RolePicker
            roles={roleOptions}
            value={selectedRoleId}
            onChange={(value) => setFilter("role", value, false)}
          />
          {roleRealityError && <p role="alert">{roleRealityError}</p>}
          {roleReality && <h2>Scenario for {roleReality.title}</h2>}
          <form className="discovery-form" onSubmit={runFinancialCalculation}>
            <label className="discovery-field">
              <span>Education cost minimum (INR, user entered)</span>
              <input type="number" min="0" value={costMin} onChange={(event) => setCostMin(event.target.value)} />
            </label>
            <label className="discovery-field">
              <span>Education cost maximum (INR, user entered)</span>
              <input type="number" min="0" value={costMax} onChange={(event) => setCostMax(event.target.value)} />
            </label>
            <label className="discovery-field">
              <span>Starting annual salary (INR, user entered)</span>
              <input type="number" min="0" value={salary} onChange={(event) => setSalary(event.target.value)} />
            </label>
            <label className="discovery-field">
              <span>Savings rate (%)</span>
              <input type="number" min="5" max="80" value={savingsRate} onChange={(event) => setSavingsRate(event.target.value)} />
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Calculating…" : "Calculate estimate"}
            </button>
          </form>
          {result?.figures && (
            <section className="discovery-result-grid" aria-live="polite">
              {Object.entries(result.figures).map(([key, figure]) => (
                <article className="explore-card" key={key}>
                  <h3>{key.replaceAll(/([A-Z])/g, " $1")}</h3>
                  <p>{figure.value ?? "Not available"}</p>
                  <DataKindBadge kind={figure.kind} />
                </article>
              ))}
              <p className="discovery-disclaimer">{result.disclaimer}</p>
            </section>
          )}
        </section>
      )}

      {mode === "outcomes" && (
        <section className="discovery-capability-section">
          <label className="discovery-field">
            <span>Search public outcomes</span>
            <input value={query} onChange={(event) => setFilter("q", event.target.value)} />
          </label>
          {pageError ? null : visibleOutcomes.length ? (
            <>
              <p className="explore-result-count">{visibleOutcomes.length} public outcomes</p>
              <div className="discovery-result-grid">
                {visibleOutcomes.map((outcome) => (
                <article className="explore-card" key={outcome._id}>
                  <h2>{outcome.title}</h2>
                  <p>{outcome.outcomeType}</p>
                  {outcome.roleOrDegree && <p>{outcome.roleOrDegree}</p>}
                  {outcome.organizationOrInstitution && <p>{outcome.organizationOrInstitution}</p>}
                  {outcome.outcomeDate && <time dateTime={outcome.outcomeDate}>{new Date(outcome.outcomeDate).toLocaleDateString()}</time>}
                </article>
                ))}
              </div>
            </>
          ) : <p className="discovery-empty">No public outcomes match this search.</p>}
        </section>
      )}

      {mode === "government" && (
        <section className="discovery-capability-section">
          <div className="discovery-filter-row">
            <label className="discovery-field">
              <span>Search government careers</span>
              <input value={query} onChange={(event) => setFilter("q", event.target.value)} />
            </label>
            <label className="discovery-field">
              <span>Education stage</span>
              <select value={stage} onChange={(event) => setFilter("stage", event.target.value)}>
                <option value="">All stages</option>
                {EDUCATION_STAGES.map((value) => <option value={value} key={value}>{value}</option>)}
              </select>
            </label>
          </div>
          {governmentJob?.job && (
            <article className="discovery-selected-job">
              <button type="button" onClick={() => setFilter("job", "")}>Close profile</button>
              <h2>{governmentJob.job.title}</h2>
              <p>{governmentJob.job.overview}</p>
              <VerificationBadge status={governmentJob.job.verification?.status} />
              {governmentJob.job.eligibility?.minimumEducation && <p>Minimum education: {governmentJob.job.eligibility.minimumEducation}</p>}
            </article>
          )}
          {pageError ? null : governmentJobs.length ? (
            <>
              <p className="explore-result-count">{governmentJobs.length} published government careers</p>
              <div className="discovery-result-grid">
                {governmentJobs.map((job) => (
                <article className="explore-card" key={job._id}>
                  <h2>{job.title}</h2>
                  <p>{job.department}</p>
                  <p>{job.category}</p>
                  <VerificationBadge status={job.verification?.status} />
                  <button type="button" onClick={() => setFilter("job", job.slug, false)}>View profile</button>
                  <Link to={`/discovery/government?${new URLSearchParams({ q: query, stage, job: job.slug })}`}>
                    Open shareable profile
                  </Link>
                </article>
                ))}
              </div>
            </>
          ) : <p className="discovery-empty">No published government careers match these filters.</p>}
        </section>
      )}
    </main>
  );
}

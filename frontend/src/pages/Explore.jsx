import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  fetchExploreDomain,
  fetchExploreDomains,
  fetchExploreGovernmentJobs,
  fetchExploreOpportunities,
  fetchExploreResources,
  fetchExploreRoles,
} from "../services/exploreService.js";
import VerificationBadge from "../components/VerificationBadge.jsx";
import { recordInterest } from "../services/studentService.js";
import { useAuth } from "../context/AuthContext.jsx";
import { EDUCATION_STAGES } from "../constants/educationStages.js";
import DiscoveryRoleActions from "../components/DiscoveryRoleActions.jsx";
import DiscoveryRoleDetail from "../components/DiscoveryRoleDetail.jsx";
import {
  clearExploreFilters,
  EXPLORE_TABS,
  removeLegacyBranchFilter,
  readExploreFilters,
  updateExploreFilter,
} from "../utils/exploreUrl.js";
import { buildDiscoveryActionUrl } from "../utils/discoveryNavigation.js";

const TABS = EXPLORE_TABS;

export default function Explore({ discoveryView = "" }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const routeParams = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [domains, setDomains] = useState([]);
  const [domainDetail, setDomainDetail] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [savingRole, setSavingRole] = useState(false);
  const [savedRoleId, setSavedRoleId] = useState("");
  const [resultCount, setResultCount] = useState(0);

  const filters = readExploreFilters(searchParams);
  const isDiscoveryRoute = location.pathname.startsWith("/discovery");
  const routeDomainSlug = routeParams.slug || "";
  const routeRoleId = routeParams.id || "";
  const isRoleDetailRoute = isDiscoveryRoute && (discoveryView === "role" || Boolean(routeRoleId));
  const { sub: subdomainId, role: urlRoleId, q: query, stage, category, difficulty } = filters;
  const tab = isRoleDetailRoute ? "roles" : filters.tab;
  const domainSlug = routeDomainSlug || filters.domain;
  const selectedRoleId = routeRoleId || urlRoleId;
  const selectedDomain =
    domains.find((item) => item.slug === domainSlug) || domainDetail?.domain || null;
  const actionSearchParams = new URLSearchParams(searchParams);
  if (routeDomainSlug) actionSearchParams.set("domain", routeDomainSlug);
  const actionSearch = actionSearchParams.toString();
  const resultSearch = actionSearch ? `?${actionSearch}` : "";
  const domainSearchParams = new URLSearchParams(actionSearchParams);
  domainSearchParams.delete("domain");
  domainSearchParams.delete("role");
  domainSearchParams.delete("roles");
  const domainSearch = domainSearchParams.toString() ? `?${domainSearchParams}` : "";

  const params = useMemo(() => ({
    domain: domains.find((item) => item.slug === domainSlug)?._id,
    sub: subdomainId,
    q: query,
    stage,
    category,
    difficulty,
    kind: tab === "exams" ? "EXAM" : tab === "opportunities" ? "OPPORTUNITY" : "",
  }), [domains, domainSlug, subdomainId, query, stage, category, difficulty, tab]);

  const searchString = searchParams.toString();
  useEffect(() => {
    const normalized = removeLegacyBranchFilter(new URLSearchParams(searchString));
    if (normalized.toString() !== searchString) setSearchParams(normalized, { replace: true });
  }, [searchString, setSearchParams]);

  useEffect(() => {
    const controller = new AbortController();
    fetchExploreDomains()
      .then((items) => setDomains(items))
      .catch(() => setError("Unable to load career domains"))
      .finally(() => !controller.signal.aborted);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!domainSlug) {
      setDomainDetail(null);
      return;
    }
    const controller = new AbortController();
    fetchExploreDomain(domainSlug, controller.signal)
      .then(setDomainDetail)
      .catch((requestError) => {
        if (requestError?.code !== "ERR_CANCELED") setError("Unable to load this domain");
      });
    return () => controller.abort();
  }, [domainSlug]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const requestParams = { q: query, stage, category, difficulty, limit: 50 };
    if (params.domain) requestParams.domain = params.domain;
    if (subdomainId) requestParams.subdomain = subdomainId;
    if (params.kind) requestParams.kind = params.kind;
    if (tab === "roles" && selectedRoleId) requestParams.role = selectedRoleId;

    const request = tab === "resources"
      ? fetchExploreResources(requestParams, controller.signal)
      : tab === "exams" || tab === "opportunities"
        ? fetchExploreOpportunities(requestParams, controller.signal)
        : domainSlug === "government-careers"
          ? fetchExploreGovernmentJobs(requestParams, controller.signal)
          : fetchExploreRoles(requestParams, controller.signal);

    request
      .then((result) => {
        setRows(result.data || []);
        setResultCount(result.pagination?.total ?? result.data?.length ?? 0);
      })
      .catch((requestError) => {
        if (requestError?.code !== "ERR_CANCELED") setError("Unable to load results");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [tab, domainSlug, subdomainId, selectedRoleId, query, stage, category, difficulty, params.kind, reloadKey, params.domain]);

  const updateFilter = (key, value) => {
    const next = updateExploreFilter(searchParams, key, value);
    const route = (pathname, queryParams = next) => {
      const queryString = queryParams.toString();
      navigate({ pathname, search: queryString ? `?${queryString}` : "" });
    };

    if (!isDiscoveryRoute) {
      setSearchParams(next, { replace: key === "q" || key === "category" });
      return;
    }

    if (key === "role") {
      if (value) {
        navigate(buildDiscoveryActionUrl("role", value, actionSearch));
        return;
      }
      const parentDomain = routeDomainSlug || (routeRoleId ? searchParams.get("domain") : "");
      next.delete("role");
      next.delete("roles");
      if (parentDomain) {
        next.delete("domain");
        route(`/discovery/domain/${encodeURIComponent(parentDomain)}`);
      } else {
        route("/discovery");
      }
      return;
    }

    if (key === "domain") {
      next.delete("domain");
      route(value ? `/discovery/domain/${encodeURIComponent(value)}` : "/discovery");
      return;
    }

    if (routeRoleId) {
      const parentDomain = searchParams.get("domain");
      next.delete("domain");
      route(
        parentDomain ? `/discovery/domain/${encodeURIComponent(parentDomain)}` : "/discovery",
        next
      );
      return;
    }

    if (routeDomainSlug) {
      next.delete("domain");
      route(`/discovery/domain/${encodeURIComponent(routeDomainSlug)}`, next);
      return;
    }
    setSearchParams(next, { replace: key === "q" || key === "category" });
  };

  const clearFilters = () => {
    const next = clearExploreFilters(tab);
    if (!isDiscoveryRoute) {
      setSearchParams(next);
      return;
    }
    const parentDomain = routeDomainSlug || (routeRoleId ? searchParams.get("domain") : "");
    if (parentDomain) {
      navigate({ pathname: `/discovery/domain/${encodeURIComponent(parentDomain)}`, search: `?${next}` });
    } else {
      navigate({ pathname: "/discovery", search: `?${next}` });
    }
  };

  const selectedRole = selectedRoleId
    ? rows.find((row) => String(row._id) === selectedRoleId) || null
    : null;

  const saveRoleInterest = async () => {
    if (!selectedRole?._id || savingRole) return;
    if (!user || user.role !== "student") {
      navigate("/login", { state: { from: { pathname: "/explore", search: window.location.search } } });
      return;
    }
    setSavingRole(true);
    try {
      await recordInterest(selectedRole._id, false);
      setSavedRoleId(selectedRole._id);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not save this role");
    } finally {
      setSavingRole(false);
    }
  };

  return (
    <main className="explore-page">
      <header className="page-hero">
        <h1>{isRoleDetailRoute ? selectedRole?.title || "Career details" : selectedDomain?.name || "Explore"}</h1>
        <p>
          {isRoleDetailRoute
            ? "Review the recorded details and choose a next step."
            : selectedDomain?.description || "Discover career domains, roles, learning resources, exams, and opportunities."}
        </p>
      </header>

      {isDiscoveryRoute && (
        <>
          <div className="discovery-breadcrumb" role="navigation" aria-label="Breadcrumb">
            <Link to={`/discovery${resultSearch}`}>Discovery</Link>
            {domainSlug && (
              <>
                <span aria-hidden="true">/</span>
                <Link to={`/discovery/domain/${encodeURIComponent(domainSlug)}${domainSearch}`}>
                  {selectedDomain?.name || domainSlug}
                </Link>
                <span className="discovery-breadcrumb-count">{selectedDomain?.roleCount ?? 0} roles</span>
              </>
            )}
            {isRoleDetailRoute && selectedRole && (
              <>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{selectedRole.title}</span>
              </>
            )}
          </div>
          <div className="discovery-capability-nav" aria-label="Discovery capabilities">
            {["compare", "switch", "experiments", "financial", "outcomes", "government"].map((item) => (
              <Link key={item} to={`/discovery/${item}${resultSearch}`}>
                {item[0].toUpperCase() + item.slice(1)}
              </Link>
            ))}
          </div>
        </>
      )}

      <section className="explore-toolbar" aria-label="Explore filters">
        <input
          type="search"
          value={query}
          placeholder="Search"
          onChange={(event) => updateFilter("q", event.target.value)}
          aria-label="Search careers"
        />
        <select value={stage} onChange={(event) => updateFilter("stage", event.target.value)} aria-label="Education stage">
          <option value="">All education stages</option>
          {EDUCATION_STAGES.map((educationStage) => (
            <option value={educationStage} key={educationStage}>{educationStage}</option>
          ))}
        </select>
        {(tab === "roles" || tab === "exams" || tab === "opportunities") && (
          <input
            value={category}
            onChange={(event) => updateFilter("category", event.target.value)}
            placeholder="Category (exact)"
            aria-label="Category"
          />
        )}
        {(tab === "resources") && (
          <select value={difficulty} onChange={(event) => updateFilter("difficulty", event.target.value)} aria-label="Difficulty">
            <option value="">All difficulty</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        )}
        <button type="button" onClick={clearFilters}>Clear filters</button>
      </section>

      <section className="domain-strip" aria-label="Career domains">
        {domains.map((domain) => (
          <button
            type="button"
            key={domain._id}
            className={domainSlug === domain.slug ? "active" : ""}
            onClick={() => updateFilter("domain", domain.slug)}
          >
            <strong>{domain.name}</strong>
            <small>{domain.roleCount} roles</small>
          </button>
        ))}
      </section>

      {domainDetail?.subdomains?.length > 0 && (
        <nav className="subdomain-chips" aria-label="Subdomains">
          {domainDetail.subdomains.map((subdomain) => (
            <button
              type="button"
              key={subdomain._id}
              className={subdomainId === subdomain._id ? "active" : ""}
              onClick={() => updateFilter("sub", subdomainId === subdomain._id ? "" : subdomain._id)}
            >
              {subdomain.name}
              <small>{subdomain.roleCount || 0}</small>
            </button>
          ))}
        </nav>
      )}

      <nav className="type-tabs explore-tabs" aria-label="Explore sections">
        {TABS.map((item) => (
          <button
            type="button"
            key={item}
            className={tab === item ? "tab active" : "tab"}
            onClick={() => updateFilter("tab", item)}
          >
            {item === "exams" ? "Exams" : item[0].toUpperCase() + item.slice(1)}
          </button>
        ))}
      </nav>

      {!loading && !error && (
        <p className="explore-result-count" aria-live="polite">
          {resultCount} {resultCount === 1 ? "result" : "results"}
          {domainSlug && selectedDomain?.roleCount !== undefined ? ` · ${selectedDomain.roleCount} roles in ${selectedDomain.name}` : ""}
        </p>
      )}

      {loading && <div className="explore-skeleton" role="status">Loading results...</div>}
      {!loading && error && (
        <div className="explore-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setReloadKey((value) => value + 1)}>Retry</button>
        </div>
      )}
      {!loading && !error && rows.length === 0 && (
        <div className="explore-empty">
          <strong>No verified data yet</strong>
          <button type="button" onClick={clearFilters}>Clear filters and try again</button>
        </div>
      )}
      {!loading && !error && rows.length > 0 && !isRoleDetailRoute && (
        <section className="explore-card-grid" aria-live="polite">
          {rows.map((row) => (
            <article className="explore-card" key={row._id}>
              <header>
                <strong>{row.title}</strong>
                {row.category && <span>{row.category}</span>}
                {tab === "roles" && <VerificationBadge status={row.verification?.status} />}
              </header>
              {row.description && <p>{row.description}</p>}
              {row.organizer && <p>{row.organizer}</p>}
              {row.provider && <p>{row.provider}</p>}
              {row.deadline && <time>{new Date(row.deadline).toLocaleDateString()}</time>}
              {tab === "roles" && domainSlug !== "government-careers" ? (
                <>
                  <Link to={buildDiscoveryActionUrl("role", row._id, actionSearch)}>View role</Link>
                  <DiscoveryRoleActions roleId={row._id} roleTitle={row.title} search={actionSearch} />
                </>
              ) : domainSlug === "government-careers" && tab === "roles" ? (
                <Link
                  to={`/discovery/government?${new URLSearchParams({
                    ...Object.fromEntries(actionSearchParams.entries()),
                    job: row.slug || "",
                  })}`}
                >
                  View government career
                </Link>
              ) : row.url || row.applyUrl ? (
                <a href={row.url || row.applyUrl} target="_blank" rel="noreferrer">Open</a>
              ) : null}
            </article>
          ))}
        </section>
      )}

      {isRoleDetailRoute && !loading && !error && !selectedRole && (
        <div className="explore-empty" role="status">This career role is not available in the catalog.</div>
      )}

      {isRoleDetailRoute && selectedRole && (
        <DiscoveryRoleDetail
          role={selectedRole}
          search={actionSearch}
          backHref={domainSlug
            ? `/discovery/domain/${encodeURIComponent(domainSlug)}${domainSearch}`
            : `/discovery${resultSearch}`}
        />
      )}

      {!isRoleDetailRoute && selectedRole && (
        <aside className="role-detail-drawer" role="dialog" aria-modal="true" aria-label={`${selectedRole.title} details`}>
          <button type="button" onClick={() => updateFilter("role", "")} aria-label="Close role details">Close</button>
          <DiscoveryRoleDetail role={selectedRole} search={actionSearch} />
          <button type="button" onClick={saveRoleInterest} disabled={savingRole || savedRoleId === selectedRole._id}>
            {savedRoleId === selectedRole._id
              ? "Saved interest"
              : savingRole
                ? "Saving..."
                : "Save interest"}
          </button>
        </aside>
      )}
    </main>
  );
}

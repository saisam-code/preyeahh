import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CareerCategoryDetails from "../components/wheel/CareerCategoryDetails.jsx";
import CareerWheel from "../components/wheel/CareerWheel.jsx";
import { CAREER_DOMAINS } from "../data/careerWheelData.js";
import { fetchPublicCareerWheel } from "../services/publicCareerService.js";

export default function CareerWheelPage() {
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [selectedCareers, setSelectedCareers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicCareerWheel(controller.signal)
      .then(setCatalog)
      .catch((requestError) => {
        if (requestError?.code !== "ERR_CANCELED") {
          setError("The career wheel is temporarily unavailable. Please try again.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const domains = useMemo(() => {
    const localMetadata = new Map(CAREER_DOMAINS.map((domain) => [domain.id, domain]));
    return catalog
      .map((domain) => {
        const metadata = localMetadata.get(domain.slug);
        if (!metadata) return null;
        return {
          ...metadata,
          id: domain.slug,
          slug: domain.slug,
          title: domain.name,
          description: domain.description,
          color: domain.color,
          shortTitle: domain.shortTitle,
          careers: domain.careers,
          specializations: domain.specializations,
        };
      })
      .filter(Boolean);
  }, [catalog]);

  const selectedDomain = domains.find((domain) => domain.id === selectedSlug) || null;

  const toggleCareer = (careerName) => {
    setSelectedCareers((current) => current.includes(careerName)
      ? current.filter((name) => name !== careerName)
      : [...current, careerName]);
  };

  const startTrackingDomain = () => {
    const primaryCareerGoal = selectedCareers.find((name) =>
      selectedDomain?.careers.some((career) => career.name === name)
    ) || "";
    navigate("/register?role=student", {
      state: {
        onboardingData: {
          interests: selectedDomain ? [selectedDomain.title] : [],
          primaryCareerGoal,
          targetRole: primaryCareerGoal,
        },
      },
    });
  };

  return (
    <div className="career-wheel-page">
      <header className="career-wheel-intro">
        <p className="landing-eyebrow">Explore without an account</p>
        <h1>Find a direction worth exploring.</h1>
        <p>
          Browse career domains, roles, and specializations from the shared career catalog.
          Explore at your own pace; the wheel does not decide a career for you.
        </p>
        <Link className="btn btn-outline" to="/">Back to home</Link>
      </header>

      {loading && <p role="status" className="career-wheel-status">Loading the career catalog…</p>}
      {!loading && error && (
        <div className="career-wheel-status" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-outline" onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}
      {!loading && !error && domains.length === 0 && (
        <p className="career-wheel-status" role="status">No career catalog entries are available yet.</p>
      )}
      {!loading && !error && domains.length > 0 && (
        <>
          <section className="career-wheel-explorer" aria-label="Career wheel exploration">
            <div className="career-wheel-visual">
              <CareerWheel
                domains={domains}
                selectedDomain={selectedDomain}
                onSelectDomain={(domain) => setSelectedSlug(domain.id)}
              />
              <p className="career-wheel-hint">Select a segment to explore its career paths.</p>
            </div>
            <CareerCategoryDetails
              domain={selectedDomain}
              selectedCareerNames={selectedCareers}
              onToggleCareer={toggleCareer}
              onAddDomainInterest={startTrackingDomain}
              isDomainSelected={false}
              publicMode
            />
          </section>
          <section className="career-wheel-cta">
            <div>
              <h2>Want to save paths for later?</h2>
              <p>Create an account to continue your career exploration and keep your interests together.</p>
            </div>
            <Link to="/get-started" className="btn btn-primary">Get started</Link>
          </section>
        </>
      )}
    </div>
  );
}

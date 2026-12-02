import { useEffect, useState } from "react";
import { getPublicCatalog } from "../services/catalogService.js";

const TYPES = [
  ["", "All verified catalogs"],
  ["GovernmentJob", "Government jobs"],
  ["GovernmentNotification", "Government notifications"],
  ["EXAM", "Exams"],
  ["CERTIFICATION", "Certifications"],
];

export default function VerifiedCatalog({ initialType = "" }) {
  const [type, setType] = useState(initialType);
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let active = true;
    setStatus("loading");
    getPublicCatalog(type ? { type } : {})
      .then((response) => {
        if (!active) return;
        setItems(response.data || []);
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => { active = false; };
  }, [type]);

  return (
    <main className="verified-catalog-page" style={{ maxWidth: 1120, margin: "0 auto", padding: "2rem 1rem" }}>
      <header>
        <h1>Verified exams, certifications &amp; government opportunities</h1>
        <p>Catalog entries appear only after an administrator checks the cited source and approves publication.</p>
        <label>
          Catalog type{" "}
          <select value={type} onChange={(event) => setType(event.target.value)}>
            {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </header>

      {status === "loading" && <p role="status">Loading verified catalog…</p>}
      {status === "error" && <p role="alert">The catalog could not be loaded. Please try again later.</p>}
      {status === "ready" && items.length === 0 && (
        <section className="empty-state" aria-live="polite">
          <h2>No verified entries published yet</h2>
          <p>There are currently no entries for this selection. We do not display unverified or placeholder facts.</p>
        </section>
      )}
      {status === "ready" && items.length > 0 && (
        <ul className="verified-catalog-list" style={{ listStyle: "none", padding: 0, display: "grid", gap: "1rem" }}>
          {items.map((item) => (
            <li key={`${item.type}-${item._id}`} className="card" style={{ padding: "1.25rem" }}>
              <p><strong>{item.type === "GovernmentJob" ? "Government job" : item.type === "GovernmentNotification" ? "Recruitment notification" : item.type.toLowerCase()}</strong></p>
              <h2>{item.title}</h2>
              <p>{item.summary || item.overview || item.eligibilitySummary || item.category}</p>
              {item.organizer && <p>Organizer: {item.organizer}</p>}
              {item.department && <p>Department: {item.department}</p>}
              {item.conductingBody && <p>Conducting body: {item.conductingBody}</p>}
              <p>Category: {item.category}</p>
              <h3>Sources checked</h3>
              <ul>
                {(item.sources || []).map((source, index) => (
                  <li key={`${source.url}-${index}`}>
                    <a href={source.url} target="_blank" rel="noreferrer">{source.name}</a>
                    {source.checkedAt && <span> · checked {new Date(source.checkedAt).toLocaleDateString()}</span>}
                    {source.claim && <p>{source.claim}</p>}
                  </li>
                ))}
                {!item.sources?.length && item.verification?.sourceUrl && (
                  <li><a href={item.verification.sourceUrl} target="_blank" rel="noreferrer">{item.verification.sourceName}</a></li>
                )}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

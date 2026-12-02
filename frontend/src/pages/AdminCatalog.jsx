import { useEffect, useState } from "react";
import {
  applyCatalogImport,
  createCatalogDraft,
  dryRunCatalogImport,
  getAdminCatalogItems,
  reviewCatalogItem,
  submitCatalogForReview,
  updateCatalogDraft,
  withdrawCatalogItem,
} from "../services/catalogService.js";
import { fetchAdminMe } from "../services/adminService.js";

const TYPES = ["GovernmentJob", "GovernmentNotification", "EXAM", "CERTIFICATION"];
const EMPTY_SAMPLE_TEMPLATE = `{
  "title": "",
  "slug": "",
  "category": "",
  "organizer": "",
  "summary": "",
  "eligibility": "",
  "officialUrl": "",
  "sources": [
    {
      "name": "",
      "url": "",
      "type": "PROFESSIONAL_BODY",
      "claim": "",
      "checkedAt": ""
    }
  ]
}`;

function editablePayload(type, data) {
  const payload = { ...data };
  for (const key of [
    "_id", "__v", "createdAt", "updatedAt", "cmsStatus", "cmsCreatedBy", "cmsUpdatedBy",
    "cmsSubmittedAt", "cmsReviewedBy", "cmsReviewedAt", "cmsReviewNotes", "isActive", "popularityScore",
  ]) delete payload[key];
  if (type === "GovernmentJob" || type === "GovernmentNotification") {
    payload.sources = payload.cmsSources || [];
    delete payload.cmsSources;
    if (payload.verification) {
      delete payload.verification.status;
      delete payload.verification.lastVerifiedDate;
      delete payload.verification.verifiedByAdmin;
    }
  } else {
    delete payload.catalogType;
    delete payload.verification;
  }
  return payload;
}

export default function AdminCatalog() {
  const [items, setItems] = useState([]);
  const [type, setType] = useState("EXAM");
  const [selected, setSelected] = useState(null);
  const [payloadText, setPayloadText] = useState("{}");
  const [importResult, setImportResult] = useState(null);
  const [importPayload, setImportPayload] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    const records = await getAdminCatalogItems();
    setItems(records);
  };

  useEffect(() => {
    fetchAdminMe()
      .then(refresh)
      .catch((error) => setMessage(error.response?.data?.message || "Admin authorization is required."));
  }, []);

  const selectRecord = (record) => {
    setSelected(record);
    setType(record.type);
    setPayloadText(JSON.stringify(editablePayload(record.type, record.data), null, 2));
    setMessage("");
  };

  const saveDraft = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const payload = JSON.parse(payloadText);
      if (selected) await updateCatalogDraft(type, selected.data._id, payload);
      else await createCatalogDraft(type, payload);
      setSelected(null);
      await refresh();
      setMessage("Draft saved. Add checked sources before submitting for review.");
    } catch (error) {
      setMessage(error.response?.data?.message || error.message || "Draft could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (record) => {
    setBusy(true);
    try {
      await submitCatalogForReview(record.type, record.data._id);
      await refresh();
      setMessage("Submitted for review by a different admin.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Entry could not be submitted.");
    } finally {
      setBusy(false);
    }
  };

  const review = async (record, decision) => {
    const notes = decision === "reject" ? window.prompt("Explain why this entry needs changes:") || "" : "";
    if (decision === "reject" && notes.trim().length < 5) return;
    setBusy(true);
    try {
      await reviewCatalogItem(record.type, record.data._id, decision, notes);
      await refresh();
      setMessage(decision === "approve" ? "Entry verified and published." : "Entry returned for changes.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Review could not be completed.");
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async (record) => {
    const notes = window.prompt("Why should this entry be unpublished?");
    if (!notes || notes.trim().length < 5) return;
    setBusy(true);
    try {
      await withdrawCatalogItem(record.type, record.data._id, notes);
      await refresh();
      setMessage("Entry withdrawn. It is no longer visible in public catalogs.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Entry could not be withdrawn.");
    } finally {
      setBusy(false);
    }
  };

  const dryRun = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setImportResult(null);
    setImportPayload(null);
    try {
      const content = await file.text();
      const format = file.name.toLowerCase().endsWith(".csv") ? "csv" : "json";
      setImportResult(await dryRunCatalogImport(format, content));
      setImportPayload({ format, content });
    } catch (error) {
      setMessage(error.response?.data?.message || error.message || "Import validation failed.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  };

  const applyImport = async () => {
    if (!importPayload || !importResult || importResult.validCount === 0) return;
    if (!window.confirm(`Import ${importResult.validCount} valid, nonduplicate rows as DRAFT? Invalid or duplicate rows will be skipped. Nothing will be published.`)) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await applyCatalogImport(importPayload.format, importPayload.content);
      setImportResult(null);
      setImportPayload(null);
      await refresh();
      setMessage(`${result.count} records imported as drafts; ${result.skippedCount} invalid or duplicate rows skipped. A separate admin must review and publish them.`);
    } catch (error) {
      setMessage(error.response?.data?.message || "Import could not be applied. Run the dry-run again and correct every row.");
    } finally {
      setBusy(false);
    }
  };

  const loadBlankTemplate = () => {
    setSelected(null);
    setType("EXAM");
    setPayloadText(EMPTY_SAMPLE_TEMPLATE);
    setMessage("");
  };

  return (
    <main className="admin-catalog-page" style={{ maxWidth: 1320, margin: "0 auto", padding: "2rem 1rem" }}>
      <header>
        <h1>Verified catalog CMS</h1>
        <p>Draft, source, and review government jobs, notifications, exams, and certifications. Only a separate admin reviewer can publish.</p>
      </header>

      {message && <p role="status">{message}</p>}
      <section aria-labelledby="catalog-import-title">
        <h2 id="catalog-import-title">Import records</h2>
        <p>Run a dry-run first. JSON must be an array of <code>{"{ type, payload }"}</code>. CSV must have <code>type,payload</code> columns; payload is a quoted JSON object. Applying revalidates the file and imports only valid, nonduplicate rows; invalid or duplicate rows are skipped, and all imported records remain drafts.</p>
        <input type="file" accept=".json,.csv,application/json,text/csv" onChange={dryRun} disabled={busy} aria-label="Choose CSV or JSON catalog file" />
        {importResult && (
          <div aria-live="polite">
            <p>{importResult.total} rows · {importResult.validCount} valid · {importResult.invalidCount} need correction</p>
            <ul>{importResult.records.map((row) => (
              <li key={row.row}>Row {row.row} · {row.title || row.type}: {row.valid ? "valid" : row.errors.join("; ")}</li>
            ))}</ul>
            <button
              type="button"
              onClick={applyImport}
              disabled={busy || importResult.validCount === 0}
            >
              Apply {importResult.validCount} valid, nonduplicate rows as DRAFT
            </button>
          </div>
        )}
      </section>

      <section aria-labelledby="catalog-template-title">
        <h2 id="catalog-template-title">Blank entry template</h2>
        <p><strong>UNVERIFIED SAMPLE – DO NOT PUBLISH</strong> · Empty fields are placeholders only, not real exam or certification facts.</p>
        <pre style={{ overflowX: "auto" }}>{EMPTY_SAMPLE_TEMPLATE}</pre>
        <button type="button" onClick={loadBlankTemplate}>Use blank template</button>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 1fr) minmax(320px, 1.4fr)", gap: "1.5rem", marginTop: "2rem" }}>
        <section aria-labelledby="catalog-items-title">
          <h2 id="catalog-items-title">Catalog records</h2>
          <button type="button" onClick={() => { setSelected(null); setPayloadText("{}"); setMessage(""); }}>New draft</button>
          {items.length === 0 && <p>No catalog records yet.</p>}
          <ul style={{ listStyle: "none", padding: 0 }}>
            {items.map((record) => (
              <li key={`${record.type}-${record.data._id}`} style={{ borderBottom: "1px solid var(--border)", padding: ".75rem 0" }}>
                <button type="button" onClick={() => selectRecord(record)}>{record.data.title} · {record.type}</button>
                <p>Status: {record.data.cmsStatus}</p>
                {["DRAFT", "REJECTED"].includes(record.data.cmsStatus) &&
                  <button type="button" disabled={busy} onClick={() => submit(record)}>Submit for review</button>}
                {record.data.cmsStatus === "PENDING_REVIEW" && (
                  <>
                    <button type="button" disabled={busy} onClick={() => review(record, "approve")}>Verify &amp; publish</button>
                    <button type="button" disabled={busy} onClick={() => review(record, "reject")}>Reject</button>
                  </>
                )}
                {record.data.cmsStatus === "PUBLISHED" && (
                  <button type="button" disabled={busy} onClick={() => withdraw(record)}>Withdraw from public catalog</button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="catalog-editor-title">
          <h2 id="catalog-editor-title">{selected ? "Edit draft" : "Create draft"}</h2>
          <form onSubmit={saveDraft}>
            <label>
              Record type{" "}
              <select value={type} onChange={(event) => setType(event.target.value)} disabled={Boolean(selected)}>
                {TYPES.map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
            <label htmlFor="catalog-json-payload">Entry JSON</label>
            <textarea
              id="catalog-json-payload"
              value={payloadText}
              onChange={(event) => setPayloadText(event.target.value)}
              rows={24}
              spellCheck="false"
              style={{ display: "block", width: "100%", fontFamily: "monospace", margin: ".75rem 0" }}
            />
            <p>Government records require a cited official source. Every source needs <code>name</code>, <code>url</code>, <code>type</code>, <code>claim</code>, and <code>checkedAt</code>. Do not enter unknown values as guesses.</p>
            <button type="submit" disabled={busy}>{busy ? "Working…" : "Save draft"}</button>
            {selected && <button type="button" onClick={() => { setSelected(null); setPayloadText("{}"); }}>Cancel edit</button>}
          </form>
        </section>
      </div>
    </main>
  );
}

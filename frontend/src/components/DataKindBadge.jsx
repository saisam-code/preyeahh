const LABELS = {
  VERIFIED: "Verified",
  USER_ENTERED: "User entered",
  ESTIMATE: "Estimate",
  ASSUMED: "Assumed",
  AI_GENERATED: "AI generated",
  UNVERIFIED: "No verified data yet",
};

export default function DataKindBadge({ kind = "UNVERIFIED" }) {
  const normalized = String(kind || "UNVERIFIED").toUpperCase();
  return (
    <span className={`badge data-kind-badge is-${normalized.toLowerCase().replaceAll("_", "-")}`}>
      {LABELS[normalized] || "No verified data yet"}
    </span>
  );
}

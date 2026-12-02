const LABELS = {
  VERIFIED: "Verified",
  PENDING_REVIEW: "Pending review",
  NEEDS_UPDATE: "Needs update",
  UNVERIFIED: "Unverified",
  REJECTED: "Rejected",
  EXPIRED: "Expired",
};

export default function VerificationBadge({ status = "UNVERIFIED" }) {
  const normalized = String(status || "UNVERIFIED").toUpperCase();
  return (
    <span className={`badge verification-badge is-${normalized.toLowerCase().replaceAll("_", "-")}`}>
      {LABELS[normalized] || "Unverified"}
    </span>
  );
}

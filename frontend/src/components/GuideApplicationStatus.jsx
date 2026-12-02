import { FaClock, FaCircleExclamation } from "react-icons/fa6";

export default function GuideApplicationStatus({ status, onBack }) {
  const isPending = status === "pending";
  return (
    <section className="guide-application-status" aria-live="polite">
      <div className="dashboard-role-badge">Guide application</div>
      <h2>{isPending ? "Your application is under review" : "Your application was not approved"}</h2>
      <div className="dashboard-card-icon" aria-hidden="true">
        {isPending ? <FaClock /> : <FaCircleExclamation />}
      </div>
      <p>
        {isPending
          ? "An administrator is reviewing your guide application. Guide workspace access will be available after approval."
          : "Your guide application was rejected, so guide workspace access is unavailable. Contact the program administrator if you need clarification."}
      </p>
      <button type="button" className="btn btn-outline" onClick={onBack}>Back to sign in</button>
    </section>
  );
}

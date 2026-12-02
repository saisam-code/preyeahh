import { Navigate, useLocation } from "react-router-dom";

const LEGACY_HASH_ROUTES = {
  students: "/guide/students",
  requests: "/guide/requests",
  roles: "/guide/content",
  duties: "/guide/content",
  guidance: "/guide/content",
  resources: "/guide/content",
  opportunities: "/guide/content",
};

export default function LegacyGuideRedirect() {
  const location = useLocation();
  const legacySection = location.hash.replace(/^#/, "");
  const pathname = LEGACY_HASH_ROUTES[legacySection] || "/guide/overview";

  return <Navigate to={{ pathname, search: location.search }} replace />;
}

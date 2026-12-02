import { lazy } from "react";
import { Route } from "react-router-dom";
import { DISCOVERY_ROUTES } from "../utils/discoveryNavigation.js";

const Explore = lazy(() => import("../pages/Explore.jsx"));
const DiscoveryCapabilityPage = lazy(() => import("../pages/DiscoveryCapabilityPage.jsx"));

export const studentDiscoveryRoutes = [
  <Route key="discovery-index" path={DISCOVERY_ROUTES.index} element={<Explore discoveryView="list" />} />,
  <Route key="discovery-domain" path={DISCOVERY_ROUTES.domain} element={<Explore discoveryView="domain" />} />,
  <Route key="discovery-role" path={DISCOVERY_ROUTES.role} element={<Explore discoveryView="role" />} />,
  <Route key="discovery-compare" path={DISCOVERY_ROUTES.compare} element={<DiscoveryCapabilityPage mode="compare" />} />,
  <Route key="discovery-switch" path={DISCOVERY_ROUTES.switch} element={<DiscoveryCapabilityPage mode="switch" />} />,
  <Route key="discovery-experiments" path={DISCOVERY_ROUTES.experiments} element={<DiscoveryCapabilityPage mode="experiments" />} />,
  <Route key="discovery-financial" path={DISCOVERY_ROUTES.financial} element={<DiscoveryCapabilityPage mode="financial" />} />,
  <Route key="discovery-outcomes" path={DISCOVERY_ROUTES.outcomes} element={<DiscoveryCapabilityPage mode="outcomes" />} />,
  <Route key="discovery-government" path={DISCOVERY_ROUTES.government} element={<DiscoveryCapabilityPage mode="government" />} />,
];

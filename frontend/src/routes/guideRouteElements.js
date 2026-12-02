import { createElement, lazy } from "react";
import { Navigate, Route } from "react-router-dom";
import { GUIDE_ROUTE_DEFINITIONS, LEGACY_GUIDE_PATH } from "./guideRouteManifest.js";

const GuidePanel = lazy(() => import("../pages/GuidePanel.jsx"));
const LegacyGuideRedirect = lazy(() => import("../pages/LegacyGuideRedirect.jsx"));

export const guideRouteElements = [
  ...GUIDE_ROUTE_DEFINITIONS.map(({ id, path }) => createElement(Route, {
    key: `guide-${id}`,
    path,
    element: createElement(GuidePanel, { section: id }),
  })),
  createElement(Route, {
    key: "guide-panel-legacy",
    path: LEGACY_GUIDE_PATH,
    element: createElement(LegacyGuideRedirect),
  }),
  createElement(Route, {
    key: "guide-index-legacy",
    path: "/guide",
    element: createElement(Navigate, { to: "/guide/overview", replace: true }),
  }),
];

import assert from "node:assert/strict";
import test from "node:test";
import { GUIDE_ROUTE_DEFINITIONS, LEGACY_GUIDE_PATH } from "./guideRouteManifest.js";
import { guideRouteElements } from "./guideRouteElements.js";

test("guide route elements cover each required destination", () => {
  const expectedPaths = [
    "/guide/overview",
    "/guide/students",
    "/guide/mentorship",
    "/guide/sessions",
    "/guide/content",
    "/guide/requests",
    "/guide/profile",
    "/guide/settings",
  ];
  const routeElements = guideRouteElements.filter((element) => expectedPaths.includes(element.props.path));

  assert.deepEqual(GUIDE_ROUTE_DEFINITIONS.map(({ path }) => path), expectedPaths);
  assert.deepEqual(routeElements.map((element) => element.props.path), expectedPaths);
  routeElements.forEach((element, index) => {
    assert.equal(element.props.element.props.section, GUIDE_ROUTE_DEFINITIONS[index].id);
  });
});

test("legacy guide dashboard path remains available for redirect", () => {
  assert.ok(guideRouteElements.some((element) => element.props.path === LEGACY_GUIDE_PATH));
  assert.ok(guideRouteElements.some((element) => element.props.path === "/guide"));
});

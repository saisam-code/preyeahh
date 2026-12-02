import test from "node:test";
import assert from "node:assert/strict";
import { CAREER_DOMAIN_CATALOG } from "../../shared/careerDomainCatalog.js";
import { CAREER_CATALOG } from "../../shared/careerCatalog.js";
import { getPublicCareerWheelCatalog } from "../services/publicCareerCatalogService.js";

test("public career wheel is derived from the shared catalogs", () => {
  const wheel = getPublicCareerWheelCatalog();

  assert.equal(wheel.length, CAREER_DOMAIN_CATALOG.length);
  assert.deepEqual(wheel.map(({ slug }) => slug), CAREER_DOMAIN_CATALOG.map(({ slug }) => slug));
  assert.deepEqual(
    wheel.map(({ careers }) => careers.length),
    CAREER_CATALOG.map(({ careers }) => careers.length)
  );
  assert.ok(wheel.every(({ slug, name, color, careers }) =>
    slug && name && color && careers.every(({ name: careerName, desc }) => careerName && desc)
  ));
});

test("public career wheel response contains only public catalog fields", () => {
  const [domain] = getPublicCareerWheelCatalog();

  assert.deepEqual(Object.keys(domain).sort(), [
    "careers",
    "color",
    "description",
    "displayOrder",
    "name",
    "shortTitle",
    "slug",
    "specializations",
  ]);
  assert.deepEqual(Object.keys(domain.careers[0]).sort(), ["desc", "name"]);
});

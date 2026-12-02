import { CAREER_CATALOG } from "../../shared/careerCatalog.js";
import { CAREER_DOMAIN_CATALOG } from "../../shared/careerDomainCatalog.js";

const careerCatalogBySlug = new Map(
  CAREER_CATALOG.map((catalog) => [catalog.domainSlug, catalog])
);

export function getPublicCareerWheelCatalog() {
  return CAREER_DOMAIN_CATALOG.map((domain) => {
    const catalog = careerCatalogBySlug.get(domain.slug);

    return {
      slug: domain.slug,
      name: domain.name,
      description: domain.description,
      color: domain.color,
      displayOrder: domain.displayOrder,
      shortTitle: catalog?.shortTitle || domain.name,
      careers: (catalog?.careers || []).map(({ name, desc }) => ({ name, desc })),
      specializations: [...(catalog?.specializations || [])],
    };
  });
}

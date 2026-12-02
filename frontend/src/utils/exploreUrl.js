export const EXPLORE_TABS = Object.freeze(["roles", "resources", "exams", "opportunities"]);

export function readExploreFilters(searchParams) {
  const requestedTab = searchParams.get("tab");
  return {
    tab: EXPLORE_TABS.includes(requestedTab) ? requestedTab : "roles",
    domain: searchParams.get("domain") || "",
    sub: searchParams.get("sub") || "",
    role: searchParams.get("role") || "",
    q: searchParams.get("q") || "",
    stage: searchParams.get("stage") || "",
    category: searchParams.get("category") || "",
    difficulty: searchParams.get("difficulty") || "",
  };
}

export function updateExploreFilter(searchParams, key, value) {
  const next = new URLSearchParams(searchParams);
  next.delete("branch");
  if (value) next.set(key, value);
  else next.delete(key);

  if (key !== "role") next.delete("role");
  if (key === "domain") {
    next.delete("sub");
  }

  return next;
}

export function clearExploreFilters(tab) {
  return new URLSearchParams({ tab });
}

export function removeLegacyBranchFilter(searchParams) {
  const next = new URLSearchParams(searchParams);
  next.delete("branch");
  return next;
}

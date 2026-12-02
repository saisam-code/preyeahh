export const DISCOVERY_ROUTES = Object.freeze({
  index: "/discovery",
  domain: "/discovery/domain/:slug",
  role: "/discovery/role/:id",
  compare: "/discovery/compare",
  switch: "/discovery/switch",
  experiments: "/discovery/experiments",
  financial: "/discovery/financial",
  outcomes: "/discovery/outcomes",
  government: "/discovery/government",
});

export const DISCOVERY_ROUTE_PATTERNS = Object.freeze(Object.values(DISCOVERY_ROUTES));

const ACTION_PATHS = Object.freeze({
  role: "/discovery/role",
  compare: "/discovery/compare",
  switch: "/discovery/switch",
  experiments: "/discovery/experiments",
  financial: "/discovery/financial",
});

function asSearchParams(search) {
  if (search instanceof URLSearchParams) return new URLSearchParams(search);
  return new URLSearchParams(String(search || "").replace(/^\?/, ""));
}

export function parseDiscoveryRoleIds(search) {
  const params = asSearchParams(search);
  const ids = [
    ...params.getAll("roles").flatMap((value) => value.split(",")),
    ...params.getAll("role"),
  ];
  return [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
}

export function buildDiscoveryActionUrl(action, roleId, search = "") {
  const path = ACTION_PATHS[action];
  if (!path) throw new RangeError(`Unsupported discovery action: ${action}`);
  const params = asSearchParams(search);
  const id = String(roleId || "").trim();
  const withQuery = () => {
    const query = params.toString();
    return query ? `?${query}` : "";
  };

  if (action === "role") {
    if (!id) throw new TypeError("A role id is required for role details");
    params.delete("role");
    params.delete("roles");
    return `${path}/${encodeURIComponent(id)}${withQuery()}`;
  }

  if (action === "compare") {
    const roleIds = parseDiscoveryRoleIds(params);
    if (id && !roleIds.includes(id)) roleIds.push(id);
    params.delete("role");
    params.delete("roles");
    if (roleIds.length) params.set("roles", roleIds.join(","));
  } else if (id) {
    params.set("role", id);
    params.delete("roles");
  }

  return `${path}${withQuery()}`;
}

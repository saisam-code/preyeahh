import axios from "axios";
import {
  clearSessionAuthCaches,
  getSessionValue,
  publishAuthChange,
  setSessionValue,
} from "./sessionState.js";

const configuredApiBase = import.meta.env.VITE_API_URL;
const API_BASE = import.meta.env.PROD
  ? configuredApiBase && configuredApiBase !== "/api"
    ? configuredApiBase
    : "https://preyeahh.onrender.com/api"
  : configuredApiBase || "/api";

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

let accessToken = null;
let csrfTokenPromise = null;

export async function ensureCsrfToken() {
  if (!csrfTokenPromise) {
    csrfTokenPromise = axios
      .get(`${API_BASE}/auth/csrf`, { withCredentials: true })
      .then(({ data }) => data.data.csrfToken)
      .catch((error) => {
        csrfTokenPromise = null;
        throw error;
      });
  }
  return csrfTokenPromise;
}

export function setAccessToken(token) {
  accessToken = token;
  setSessionValue("pp_access_token", token);
}

export function getAccessToken() {
  if (accessToken) return accessToken;
  const stored = getSessionValue("pp_access_token");
  if (stored) accessToken = stored;
  return accessToken;
}

export function setActiveRole(role) {
  setSessionValue("pp_active_role", role);
}

export function getActiveRole() {
  return getSessionValue("pp_active_role");
}

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise = null;

export function clearAuthSession({ broadcast = false, action = "logout" } = {}) {
  accessToken = null;
  refreshPromise = null;
  clearSessionAuthCaches();
  if (broadcast) publishAuthChange(action);
}

async function performRefresh() {
  const role = getActiveRole();
  if (!role) throw new Error("No active role to refresh");
  const csrfToken = await ensureCsrfToken();

  const path =
    role === "admin" ? "/admin/refresh" :
    role === "guide" ? "/guides/refresh" :
    role === "parent" ? "/auth/extended/parent/refresh" :
    role === "institution" ? "/auth/extended/institution/refresh" :
    "/students/refresh";
  const { data } = await axios.post(`${API_BASE}${path}`, {}, {
    withCredentials: true,
    headers: { "X-CSRF-Token": csrfToken },
  });

  setAccessToken(data.data.accessToken);
  return data.data.accessToken;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const url = original?.url || "";

    const isAuthEndpoint =
      url.includes("/login") ||
      url.includes("/register") ||
      url.includes("/refresh");
    const isGoogleOnboardingEndpoint = url.includes("/students/google-onboarding");

    if (error.response?.status === 401 && !original._retry && getActiveRole() && !isAuthEndpoint && !isGoogleOnboardingEndpoint) {
      original._retry = true;
      try {
        if (!refreshPromise) refreshPromise = performRefresh().finally(() => { refreshPromise = null; });
        const newToken = await refreshPromise;
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch {
        clearAuthSession({ broadcast: true });
      }
    }

    return Promise.reject(error);
  }
);

export default api;

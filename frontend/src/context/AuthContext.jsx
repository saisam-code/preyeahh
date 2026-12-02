/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api, {
  setAccessToken,
  getAccessToken,
  setActiveRole,
  getActiveRole,
  ensureCsrfToken,
  clearAuthSession,
} from "../services/api.js";
import {
  getSessionValue,
  isAuthSessionOnly,
  publishAuthChange,
  setAuthSessionOnly,
  setSessionValue,
  subscribeToAuthChanges,
} from "../services/sessionState.js";
import { createIdleTimeoutManager } from "../services/parentIdleTimeout.js";

const AuthContext = createContext(null);
const USER_STORAGE_KEY = "pp_user";

function storeUser(user) {
  setSessionValue(USER_STORAGE_KEY, user ? JSON.stringify(user) : null);
}

function loadStoredUser() {
  try {
    const raw = getSessionValue(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const activeRole = getActiveRole();
    const cachedUser = loadStoredUser();
    return cachedUser?.role === activeRole ? cachedUser : null;
  });
  const [initialized, setInitialized] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (window.location.pathname === "/google-onboarding") {
      setInitialized(true);
      return;
    }

    (async () => {
      const role = getActiveRole();
      const cached = loadStoredUser();

      if (role === "admin" || !role || !cached) {
        setInitialized(true);
        return;
      }

      try {
        const mePath =
          role === "guide" ? "/guides/me" :
          role === "parent" ? "/auth/extended/parent/me" :
          role === "institution" ? "/auth/extended/institution/me" :
          "/students/me";

        if (!getAccessToken()) {
          const refreshPath =
            role === "guide" ? "/guides/refresh" :
            role === "parent" ? "/auth/extended/parent/refresh" :
            role === "institution" ? "/auth/extended/institution/refresh" :
            "/students/refresh";
          const { data } = await api.post(refreshPath);
          setAccessToken(data.data.accessToken);
        }

        const { data } = await api.get(mePath);
        setUser(data.data);
        storeUser(data.data);
      } catch {
        clearAuthSession({ broadcast: true });
        setUser(null);
      } finally {
        setInitialized(true);
      }
    })();
  }, []);

  useEffect(() => subscribeToAuthChanges((message) => {
    if (message.action === "activity") return;
    if (message.action !== "session" || message.sessionOnly !== false) {
      clearAuthSession();
      setUser(null);
      setInitialized(true);
    }
    window.location.reload();
  }), []);

  const registerParent = useCallback(async (payload) => {
    setLoading(true);
    try {
      const { data } = await api.post("/auth/extended/parent/register", payload);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const registerInstitution = useCallback(async (payload) => {
    setLoading(true);
    try {
      const { data } = await api.post("/auth/extended/institution/register", payload);
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  // Direct session setter for OAuth callbacks and onboarding completion
  const setSession = useCallback(({ user, accessToken, role }) => {
    if (accessToken) setAccessToken(accessToken);
    if (role) setActiveRole(role);
    storeUser(user);
    if ((role || user?.role) === "parent") setSessionValue("pp_parent_last_activity", String(Date.now()));
    setUser(user);
    publishAuthChange("session", role || user?.role || null, { sessionOnly: isAuthSessionOnly() });
  }, []);

  // Shared manual (email/password) login for student, guide, parent, institution.
  const login = useCallback(async (role, { email, password, sessionOnly = false }) => {
    setLoading(true);
    setAuthSessionOnly(sessionOnly);
    try {
      const path =
        role === "guide" ? "/guides/login" :
        role === "parent" ? "/auth/extended/parent/login" :
        role === "institution" ? "/auth/extended/institution/login" :
        "/students/login";
      const { data } = await api.post(path, { email, password, sessionOnly });
      const loggedInUser = data.data.user;

      setSession({
        user: loggedInUser,
        accessToken: data.data.accessToken,
        role,
      });

      return loggedInUser;
    } finally {
      setLoading(false);
    }
  }, [setSession]);

  // Merge fresh fields (e.g. updated AI preferences) into the cached user
  const updateUser = useCallback((patch) => {
    setUser((prev) => {
      const base = prev || loadStoredUser() || {};
      const next = { ...base, ...patch };
      storeUser(next);
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      const csrfToken = await ensureCsrfToken();
      await api.post("/auth/logout", {}, { headers: { "X-CSRF-Token": csrfToken } });
    } catch {
      // local state clears regardless of network outcome
    }
    clearAuthSession({ broadcast: true });
    setUser(null);
  }, []);

  useEffect(() => {
    if (user?.role !== "parent") return undefined;

    const storedActivity = Number(getSessionValue("pp_parent_last_activity"));
    const initialActivityAt = Number.isFinite(storedActivity) && storedActivity > 0
      ? storedActivity
      : Date.now();
    let lastPersistedAt = initialActivityAt;
    let lastBroadcastAt = 0;

    if (!storedActivity) setSessionValue("pp_parent_last_activity", String(initialActivityAt));

    const idleTimeout = createIdleTimeoutManager({
      initialActivityAt,
      onTimeout: () => { void logout(); },
      onActivity: (timestamp, broadcast) => {
        if (timestamp - lastPersistedAt >= 5000) {
          setSessionValue("pp_parent_last_activity", String(timestamp));
          lastPersistedAt = timestamp;
        }
        if (broadcast && timestamp - lastBroadcastAt >= 5000) {
          publishAuthChange("activity", "parent", { timestamp });
          lastBroadcastAt = timestamp;
        }
      },
    });

    const recordActivity = () => idleTimeout.recordActivity(Date.now(), true);
    const onCrossTabActivity = (message) => {
      if (message.action === "activity" && message.role === "parent") {
        idleTimeout.recordActivity(Number(message.timestamp), false);
      }
    };
    const unsubscribe = subscribeToAuthChanges(onCrossTabActivity);
    const activityEvents = ["pointerdown", "keydown", "touchstart", "scroll", "mousemove"];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, recordActivity, { passive: true }));
    const checkOnVisibility = () => {
      if (document.visibilityState === "visible") idleTimeout.check();
    };
    document.addEventListener("visibilitychange", checkOnVisibility);

    return () => {
      idleTimeout.stop();
      unsubscribe();
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, recordActivity));
      document.removeEventListener("visibilitychange", checkOnVisibility);
    };
  }, [user?.role, logout]);

  const value = useMemo(
    () => ({
      user, role: user?.role || null, isAuthenticated: !!user, initialized, loading,
      registerParent, registerInstitution, login, setSession, updateUser, logout,
    }),
    [user, initialized, loading, registerParent, registerInstitution, login, setSession, updateUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}

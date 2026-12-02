const AUTH_CHANGE_KEY = "pp_auth_change";
const AUTH_CHANNEL_NAME = "pp-auth-session";
const SESSION_ONLY_KEY = "pp_session_only";
const TAB_ID = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const AUTH_CACHE_KEYS = [
  "pp_access_token",
  "pp_active_role",
  "pp_user",
  "pp_admin_user",
  "pp_parent_last_activity",
];
const LOGOUT_CACHE_KEYS = ["pp_google_signup_draft", "preyeahh.student-onboarding.guest"];
const listeners = new Set();
const receivedIds = new Set();
let channel = null;

export function getSessionStorage() {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function getLocalStorage() {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readStorage(storage, key) {
  try {
    return storage?.getItem(key) || null;
  } catch {
    return null;
  }
}

function clearAuthKeys(storage) {
  try {
    for (const key of [...AUTH_CACHE_KEYS, SESSION_ONLY_KEY]) storage?.removeItem(key);
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

function getAuthStorage() {
  const session = getSessionStorage();
  const persistent = getLocalStorage();
  if (readStorage(session, SESSION_ONLY_KEY) === "true") return session;
  if (readStorage(persistent, SESSION_ONLY_KEY) === "false") return persistent;
  if (readStorage(session, "pp_active_role") || readStorage(session, "pp_access_token")) return session;
  if (readStorage(persistent, "pp_active_role") || readStorage(persistent, "pp_access_token")) {
    try {
      persistent?.setItem(SESSION_ONLY_KEY, "false");
    } catch {
      // Continue using the existing persistent session if the marker cannot be written.
    }
    return persistent;
  }
  return session;
}

export function setAuthSessionOnly(sessionOnly) {
  const session = getSessionStorage();
  const persistent = getLocalStorage();
  clearAuthKeys(session);
  clearAuthKeys(persistent);
  try {
    if (sessionOnly) session?.setItem(SESSION_ONLY_KEY, "true");
    else persistent?.setItem(SESSION_ONLY_KEY, "false");
  } catch {
    // Auth state will still remain in the browser's available session store.
  }
}

export function isAuthSessionOnly() {
  return readStorage(getAuthStorage(), SESSION_ONLY_KEY) !== "false";
}

export function getSessionValue(key) {
  return readStorage(getAuthStorage(), key);
}

export function setSessionValue(key, value) {
  const storage = getAuthStorage();
  try {
    if (value == null) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

export function clearSessionAuthCaches() {
  clearAuthKeys(getSessionStorage());
  clearAuthKeys(getLocalStorage());
  for (const storage of [getSessionStorage(), getLocalStorage()]) {
    try {
      for (const key of LOGOUT_CACHE_KEYS) storage?.removeItem(key);
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
  }
}

export function clearLegacyAuthCaches() {
  clearAuthKeys(getLocalStorage());
}

function getChannel() {
  if (!channel && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    channel.onmessage = ({ data }) => dispatchAuthChange(data);
  }
  return channel;
}

function dispatchAuthChange(message) {
  if (!message || message.type !== AUTH_CHANGE_KEY || message.source === TAB_ID) return;
  if (message.id && receivedIds.has(message.id)) return;
  if (message.id) {
    receivedIds.add(message.id);
    if (receivedIds.size > 100) receivedIds.delete(receivedIds.values().next().value);
  }
  for (const listener of listeners) listener(message);
}

export function publishAuthChange(action, role = null, details = {}) {
  const message = {
    type: AUTH_CHANGE_KEY,
    action,
    role,
    ...details,
    source: TAB_ID,
    id: `${TAB_ID}:${Date.now()}:${Math.random()}`,
  };

  try {
    getChannel()?.postMessage(message);
  } catch {
    // The localStorage event below is the compatibility fallback.
  }

  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(AUTH_CHANGE_KEY, JSON.stringify(message));
      window.localStorage.removeItem(AUTH_CHANGE_KEY);
    }
  } catch {
    // BroadcastChannel remains available when localStorage is disabled.
  }
}

export function subscribeToAuthChanges(listener) {
  listeners.add(listener);
  getChannel();

  const onStorage = (event) => {
    if (event.key !== AUTH_CHANGE_KEY || !event.newValue) return;
    try {
      dispatchAuthChange(JSON.parse(event.newValue));
    } catch {
      // Ignore malformed cross-tab messages.
    }
  };

  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}


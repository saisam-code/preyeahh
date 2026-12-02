import test from "node:test";
import assert from "node:assert/strict";
import {
  clearLegacyAuthCaches,
  clearSessionAuthCaches,
  getSessionValue,
  isAuthSessionOnly,
  setAuthSessionOnly,
  publishAuthChange,
  setSessionValue,
  subscribeToAuthChanges,
} from "./sessionState.js";

class FakeBroadcastChannel {
  static instances = [];

  constructor(name) {
    this.name = name;
    this.messages = [];
    FakeBroadcastChannel.instances.push(this);
  }

  postMessage(message) {
    this.messages.push(message);
  }

  close() {}

  static deliver(message) {
    for (const instance of FakeBroadcastChannel.instances) {
      instance.onmessage?.({ data: message });
    }
  }
}

test("role switches and logout keep auth caches session-scoped and clear every role cache", () => {
  const previousWindow = globalThis.window;
  const sessionValues = new Map();
  const localValues = new Map([
    ["pp_access_token", "persisted-token"],
    ["pp_active_role", "persisted-role"],
    ["pp_user", "persisted-user"],
    ["pp_admin_user", "persisted-admin"],
  ]);
  const sessionStorage = {
    getItem: (key) => sessionValues.get(key) || null,
    setItem: (key, value) => sessionValues.set(key, value),
    removeItem: (key) => sessionValues.delete(key),
  };
  const localStorage = {
    getItem: (key) => localValues.get(key) || null,
    setItem: (key, value) => localValues.set(key, value),
    removeItem: (key) => localValues.delete(key),
  };
  globalThis.window = { sessionStorage, localStorage };

  try {
    clearLegacyAuthCaches();
    setSessionValue("pp_access_token", "student-token");
    setSessionValue("pp_active_role", "student");
    setSessionValue("pp_user", "student-user");
    setSessionValue("pp_active_role", "admin");
    setSessionValue("pp_access_token", "admin-token");

    assert.equal(getSessionValue("pp_active_role"), "admin");
    assert.equal(getSessionValue("pp_access_token"), "admin-token");
    assert.equal(localValues.size, 0);

    setAuthSessionOnly(true);
    setSessionValue("pp_access_token", "session-token");
    setSessionValue("pp_admin_user", "shared-admin");
    assert.equal(sessionValues.get("pp_access_token"), "session-token");
    assert.equal(localValues.has("pp_access_token"), false);
    assert.equal(isAuthSessionOnly(), true);
    assert.equal(localValues.has("pp_admin_user"), false);

    setAuthSessionOnly(false);
    setSessionValue("pp_access_token", "remembered-token");
    assert.equal(localValues.get("pp_access_token"), "remembered-token");
    assert.equal(isAuthSessionOnly(), false);

    setSessionValue("pp_admin_user", "remembered-admin");
    clearSessionAuthCaches();
    assert.equal(sessionValues.size, 0);
    assert.equal(localValues.size, 0);
  } finally {
    globalThis.window = previousWindow;
  }
});

test("auth session changes from another tab are delivered, while own-tab messages are ignored", () => {
  const previousWindow = globalThis.window;
  const previousChannel = globalThis.BroadcastChannel;
  const listeners = new Map();
  globalThis.window = {
    localStorage: {
      setItem() {},
      removeItem() {},
    },
    addEventListener(name, listener) {
      listeners.set(name, listener);
    },
    removeEventListener(name) {
      listeners.delete(name);
    },
  };
  globalThis.BroadcastChannel = FakeBroadcastChannel;
  FakeBroadcastChannel.instances = [];

  const received = [];
  const unsubscribe = subscribeToAuthChanges((message) => received.push(message));
  try {
    FakeBroadcastChannel.deliver({
      type: "pp_auth_change",
      action: "logout",
      role: null,
      source: "another-tab",
    });
    assert.equal(received.length, 1);
    assert.equal(received[0].action, "logout");

    publishAuthChange("session", "guide");
    const ownMessage = FakeBroadcastChannel.instances[0].messages[0];
    FakeBroadcastChannel.deliver(ownMessage);
    assert.equal(received.length, 1);
  } finally {
    unsubscribe();
    globalThis.window = previousWindow;
    globalThis.BroadcastChannel = previousChannel;
  }
});

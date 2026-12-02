import test from "node:test";
import assert from "node:assert/strict";
import { createIdleTimeoutManager, PARENT_IDLE_TIMEOUT_MS } from "./parentIdleTimeout.js";

function fakeClock() {
  let time = 0;
  let nextId = 0;
  const timers = new Map();
  return {
    now: () => time,
    setTimer(callback, delay) {
      const id = ++nextId;
      timers.set(id, { callback, at: time + delay });
      return id;
    },
    clearTimer(id) {
      timers.delete(id);
    },
    advance(milliseconds) {
      time += milliseconds;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= time) {
          timers.delete(id);
          timer.callback();
        }
      }
    },
  };
}

test("parent idle session expires after 30 minutes and activity restarts the deadline", () => {
  const clock = fakeClock();
  let expired = 0;
  const manager = createIdleTimeoutManager({
    initialActivityAt: clock.now(),
    onTimeout: () => { expired += 1; },
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
  });

  clock.advance(PARENT_IDLE_TIMEOUT_MS - 1);
  assert.equal(expired, 0);
  manager.recordActivity(clock.now());
  clock.advance(PARENT_IDLE_TIMEOUT_MS - 1);
  assert.equal(expired, 0);
  clock.advance(1);
  assert.equal(expired, 1);
  manager.recordActivity(clock.now());
  assert.equal(expired, 1);
});

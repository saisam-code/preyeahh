export const PARENT_IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export function createIdleTimeoutManager({
  initialActivityAt,
  timeoutMs = PARENT_IDLE_TIMEOUT_MS,
  onTimeout,
  onActivity,
  now = Date.now,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) {
  let lastActivityAt = Number.isFinite(initialActivityAt) ? initialActivityAt : now();
  let timer = null;
  let stopped = false;
  let expired = false;

  const check = () => {
    if (stopped || expired) return;
    const remaining = timeoutMs - (now() - lastActivityAt);
    if (remaining <= 0) {
      expired = true;
      if (timer !== null) clearTimer(timer);
      timer = null;
      onTimeout();
      return;
    }
    if (timer !== null) clearTimer(timer);
    timer = setTimer(check, remaining);
  };

  const recordActivity = (timestamp = now(), broadcast = true) => {
    if (stopped || expired || !Number.isFinite(timestamp)) return;
    if (timestamp > lastActivityAt) {
      lastActivityAt = timestamp;
      onActivity?.(lastActivityAt, broadcast);
    }
    check();
  };

  check();

  return {
    check,
    recordActivity,
    stop() {
      stopped = true;
      if (timer !== null) clearTimer(timer);
      timer = null;
    },
    getLastActivityAt: () => lastActivityAt,
  };
}

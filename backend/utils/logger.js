import crypto from "node:crypto";

const isDevelopment = process.env.NODE_ENV !== "production";

const SENSITIVE_KEYS = new Set([
  "password",
  "accessToken",
  "refreshToken",
  "authorization",
  "cookie",
  "code",
  "googleId",
]);

function redact(value, seen = new WeakSet()) {
  if (!value || typeof value !== "object") return value;
  if (seen.has(value)) return "[Circular]";
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => redact(item, seen));
  return Object.fromEntries(
    Object.entries(value).map(([key, nested]) => [
      key,
      SENSITIVE_KEYS.has(key.toLowerCase()) ? "[REDACTED]" : redact(nested, seen),
    ])
  );
}

const logger = {
  dev: (...args) => {
    if (isDevelopment) console.log(...args);
  },
  info: (...args) => {
    console.log(...args);
  },
  warn: (...args) => {
    console.warn(...args);
  },
  error: (...args) => {
    console.error(...args);
  },
  structured: (level, event, fields = {}) => {
    const record = {
      level,
      event,
      timestamp: new Date().toISOString(),
      ...redact(fields),
    };
    const line = JSON.stringify(record);
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  },
};

export default logger;

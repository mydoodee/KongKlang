type LogLevel = "debug" | "info" | "warn" | "error";

const SENSITIVE_KEY_PATTERNS = [
  "password",
  "passwd",
  "secret",
  "token",
  "session",
  "cookie",
  "authorization",
  "apikey",
  "api_key",
  "database_url",
  "direct_url",
  "credential",
  "privatekey",
  "private_key",
];

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase();
  return SENSITIVE_KEY_PATTERNS.some((pattern) => normalized.includes(pattern));
}

function scrubStringSecrets(input: string): string {
  return input
    .replace(/(postgres(?:ql)?:\/\/)([^:@\s]+):([^@\s]+)@/gi, "$1[REDACTED]@")
    .replace(/(Bearer\s+)[A-Za-z0-9._\-~+/]+=*/gi, "$1[REDACTED]");
}

export function sanitizeForLog(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return "[MAX_DEPTH]";
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string") {
    return scrubStringSecrets(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubStringSecrets(value.message),
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForLog(item, depth + 1));
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(record)) {
      sanitized[key] = isSensitiveKey(key)
        ? "[REDACTED]"
        : sanitizeForLog(val, depth + 1);
    }
    return sanitized;
  }
  return String(value);
}

function writeLog(
  level: LogLevel,
  message: string,
  meta?: Record<string, unknown>
): void {
  if (process.env.NODE_ENV === "test" && level !== "error") {
    return;
  }

  const entry: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    level,
    service: "kongklang",
    message,
  };

  if (meta && Object.keys(meta).length > 0) {
    entry.meta = sanitizeForLog(meta);
  }

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger = {
  debug(message: string, meta?: Record<string, unknown>): void {
    if (process.env.NODE_ENV === "development") {
      writeLog("debug", message, meta);
    }
  },
  info(message: string, meta?: Record<string, unknown>): void {
    writeLog("info", message, meta);
  },
  warn(message: string, meta?: Record<string, unknown>): void {
    writeLog("warn", message, meta);
  },
  error(message: string, meta?: Record<string, unknown>): void {
    writeLog("error", message, meta);
  },
};

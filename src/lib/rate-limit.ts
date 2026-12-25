import { RateLimitError } from "@/lib/errors";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  check(key: string, limit: number, windowMs: number): RateLimitResult;
  reset(key?: string): void;
}

interface BucketEntry {
  timestamps: number[];
}

export class MemorySlidingWindowRateLimiter implements RateLimiter {
  private readonly store = new Map<string, BucketEntry>();

  public check(key: string, limit: number, windowMs: number): RateLimitResult {
    const now = Date.now();
    const windowStart = now - windowMs;

    const existing = this.store.get(key) ?? { timestamps: [] };
    const recent = existing.timestamps.filter((ts) => ts > windowStart);

    if (recent.length >= limit) {
      const oldest = recent[0] ?? now;
      const resetMs = oldest + windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetMs - now) / 1000));
      this.store.set(key, { timestamps: recent });
      return {
        allowed: false,
        remaining: 0,
        resetAt: new Date(resetMs),
        retryAfterSeconds,
      };
    }

    recent.push(now);
    this.store.set(key, { timestamps: recent });

    // Prevent unbounded growth on long-lived instances
    if (this.store.size > 5000) {
      for (const [k, entry] of this.store.entries()) {
        const active = entry.timestamps.filter((ts) => ts > windowStart);
        if (active.length === 0) {
          this.store.delete(k);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, limit - recent.length),
      resetAt: new Date(now + windowMs),
      retryAfterSeconds: 0,
    };
  }

  public reset(key?: string): void {
    if (key) {
      this.store.delete(key);
    } else {
      this.store.clear();
    }
  }
}

export const defaultRateLimiter = new MemorySlidingWindowRateLimiter();

export function enforceRateLimit(
  namespace: string,
  identifier: string,
  limit: number,
  windowMs: number,
  limiter: RateLimiter = defaultRateLimiter
): void {
  const result = limiter.check(`${namespace}:${identifier}`, limit, windowMs);
  if (!result.allowed) {
    throw new RateLimitError(
      "ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
      result.retryAfterSeconds
    );
  }
}

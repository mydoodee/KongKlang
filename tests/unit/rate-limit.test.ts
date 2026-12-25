import { describe, expect, it } from "vitest";
import { RateLimitError } from "@/lib/errors";
import {
  MemorySlidingWindowRateLimiter,
  enforceRateLimit,
} from "@/lib/rate-limit";

describe("rate limiter", () => {
  it("allows requests within quota and blocks once exceeded", () => {
    const limiter = new MemorySlidingWindowRateLimiter();

    expect(() =>
      enforceRateLimit("login", "127.0.0.1", 2, 60_000, limiter)
    ).not.toThrow();
    expect(() =>
      enforceRateLimit("login", "127.0.0.1", 2, 60_000, limiter)
    ).not.toThrow();
    expect(() =>
      enforceRateLimit("login", "127.0.0.1", 2, 60_000, limiter)
    ).toThrow(RateLimitError);

    // Different identifier has its own quota
    expect(() =>
      enforceRateLimit("login", "127.0.0.2", 2, 60_000, limiter)
    ).not.toThrow();
  });
});

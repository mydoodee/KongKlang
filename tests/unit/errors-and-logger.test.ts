import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ConflictError,
  ForbiddenError,
  RateLimitError,
  UnauthorizedError,
  mapErrorToPayload,
} from "@/lib/errors";
import { sanitizeForLog } from "@/lib/logger";

describe("error mapping", () => {
  it("maps ZodError to 400 VALIDATION_ERROR with field details", () => {
    const schema = z.object({ email: z.string().email() });
    const parsed = schema.safeParse({ email: "bad" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const mapped = mapErrorToPayload(parsed.error, "req-1");
      expect(mapped.status).toBe(400);
      expect(mapped.payload.error.code).toBe("VALIDATION_ERROR");
      expect(mapped.payload.error.details?.[0]?.field).toBe("email");
      expect(mapped.payload.error.requestId).toBe("req-1");
    }
  });

  it("maps AppError subclasses and RateLimitError Retry-After header", () => {
    expect(mapErrorToPayload(new UnauthorizedError()).status).toBe(401);
    expect(mapErrorToPayload(new ForbiddenError()).status).toBe(403);
    expect(mapErrorToPayload(new ConflictError()).status).toBe(409);

    const rateLimited = mapErrorToPayload(new RateLimitError("slow down", 45));
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.headers?.["Retry-After"]).toBe("45");
  });

  it("hides internal error messages on unexpected exceptions", () => {
    const mapped = mapErrorToPayload(
      new Error("postgresql://secret:password@host/db"),
      "req-500"
    );
    expect(mapped.status).toBe(500);
    expect(mapped.payload.error.code).toBe("INTERNAL_ERROR");
    expect(mapped.payload.error.message).not.toContain("postgresql://");
  });
});

describe("logger sensitive data redaction", () => {
  it("recursively redacts secrets, passwords, tokens, and cookies", () => {
    const sanitized = sanitizeForLog({
      email: "user@kongklang.app",
      password: "MySecretPassword1",
      nested: {
        passwordHash: "scrypt$...",
        sessionToken: "abc123",
        authorization: "Bearer xyz",
        cookie: "kongklang_session=secret",
        DATABASE_URL: "postgres://...",
        safeField: "ok",
      },
    }) as Record<string, unknown>;

    expect(sanitized.email).toBe("user@kongklang.app");
    expect(sanitized.password).toBe("[REDACTED]");

    const nested = sanitized.nested as Record<string, unknown>;
    expect(nested.passwordHash).toBe("[REDACTED]");
    expect(nested.sessionToken).toBe("[REDACTED]");
    expect(nested.authorization).toBe("[REDACTED]");
    expect(nested.cookie).toBe("[REDACTED]");
    expect(nested.DATABASE_URL).toBe("[REDACTED]");
    expect(nested.safeField).toBe("ok");

    const errorSanitized = sanitizeForLog(
      new Error("Failed connecting postgresql://user:supersecret@db.neon.tech/neondb with Bearer mytoken123")
    ) as { message: string };
    expect(errorSanitized.message).not.toContain("supersecret");
    expect(errorSanitized.message).not.toContain("mytoken123");
    expect(errorSanitized.message).toContain("[REDACTED]");
  });
});

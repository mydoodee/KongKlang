import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "@/modules/auth/auth.validation";

describe("auth Zod validation schemas", () => {
  it("normalizes email and accepts valid registration input", () => {
    const parsed = registerSchema.parse({
      email: "  Mintra@Example.COM  ",
      password: "Password123",
      displayName: "  มินตรา  ",
    });

    expect(parsed.email).toBe("mintra@example.com");
    expect(parsed.displayName).toBe("มินตรา");
  });

  it("rejects weak passwords and invalid emails", () => {
    expect(
      registerSchema.safeParse({
        email: "not-an-email",
        password: "Password123",
        displayName: "Mintra",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: "a@b.com",
        password: "short1",
        displayName: "Mintra",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: "a@b.com",
        password: "onlyletters",
        displayName: "Mintra",
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: "a@b.com",
        password: "123456789",
        displayName: "Mintra",
      }).success
    ).toBe(false);
  });

  it("validates login, forgot-password, reset-password and verify-email inputs", () => {
    expect(
      loginSchema.safeParse({ email: "user@test.com", password: "x" }).success
    ).toBe(true);
    expect(
      forgotPasswordSchema.safeParse({ email: "user@test.com" }).success
    ).toBe(true);
    expect(
      resetPasswordSchema.safeParse({
        token: "1234567890123456",
        newPassword: "NewPassword9",
      }).success
    ).toBe(true);
    expect(verifyEmailSchema.safeParse({ token: "short" }).success).toBe(false);
  });
});

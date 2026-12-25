import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/modules/auth/password";

describe("password hashing (scrypt)", () => {
  it("hashes and verifies a valid password with unique salts", async () => {
    const hash1 = await hashPassword("KongKlang2026!");
    const hash2 = await hashPassword("KongKlang2026!");

    expect(hash1).toMatch(/^scrypt\$16384\$8\$1\$[a-f0-9]+\$[a-f0-9]+$/);
    expect(hash1).not.toBe(hash2);
    expect(await verifyPassword("KongKlang2026!", hash1)).toBe(true);
    expect(await verifyPassword("KongKlang2026!", hash2)).toBe(true);
  });

  it("rejects wrong passwords and malformed hashes", async () => {
    const hash = await hashPassword("ValidPass123");

    expect(await verifyPassword("WrongPass123", hash)).toBe(false);
    expect(await verifyPassword("ValidPass123", "not-a-valid-hash")).toBe(false);
    expect(await verifyPassword("ValidPass123", "scrypt$bad$8$1$aa$bb")).toBe(false);
  });
});

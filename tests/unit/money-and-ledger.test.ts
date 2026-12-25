import { describe, expect, it } from "vitest";
import { ValidationError } from "@/lib/errors";
import {
  assertBalancedJournalLines,
  fromMinorUnits,
  sumMinorUnits,
  toMinorUnits,
  toPositiveMinorUnits,
} from "@/lib/money";

describe("Exact decimal money arithmetic (no floating-point errors)", () => {
  it("converts decimal strings to minor units (satang) and back accurately", () => {
    // Classic JS float trap: 0.1 + 0.2 = 0.30000000000000004
    const sum = sumMinorUnits([toMinorUnits("0.10"), toMinorUnits("0.20")]);
    expect(fromMinorUnits(sum)).toBe("0.30");

    expect(toMinorUnits("10000")).toBe(BigInt(1000000));
    expect(toMinorUnits("1349.5")).toBe(BigInt(134950));
    expect(fromMinorUnits(BigInt(-25050))).toBe("-250.50");
  });

  it("rejects malformed amounts and non-positive values when positive required", () => {
    expect(() => toMinorUnits("100.123")).toThrow(ValidationError);
    expect(() => toMinorUnits("abc")).toThrow(ValidationError);
    expect(() => toPositiveMinorUnits("0.00")).toThrow(ValidationError);
    expect(() => toPositiveMinorUnits("-50.00")).toThrow(ValidationError);
  });
});

describe("Double-entry Ledger balance invariant", () => {
  it("accepts balanced multi-line journal entries", () => {
    const res = assertBalancedJournalLines([
      { debit: "1000.50", credit: "0.00", currency: "THB" },
      { debit: "0.00", credit: "600.25", currency: "THB" },
      { debit: "0.00", credit: "400.25", currency: "THB" },
    ]);
    expect(res.totalMinor).toBe(BigInt(100050));
    expect(res.currency).toBe("THB");
  });

  it("rejects unbalanced, single-line, dual-side, or mixed-currency entries", () => {
    // Unbalanced
    expect(() =>
      assertBalancedJournalLines([
        { debit: "1000.00", credit: "0.00", currency: "THB" },
        { debit: "0.00", credit: "999.99", currency: "THB" },
      ])
    ).toThrow(ValidationError);

    // Fewer than 2 lines
    expect(() =>
      assertBalancedJournalLines([
        { debit: "100.00", credit: "0.00", currency: "THB" },
      ])
    ).toThrow(ValidationError);

    // Both debit and credit on same line
    expect(() =>
      assertBalancedJournalLines([
        { debit: "100.00", credit: "100.00", currency: "THB" },
        { debit: "0.00", credit: "0.00", currency: "THB" },
      ])
    ).toThrow(ValidationError);

    // Mixed currency
    expect(() =>
      assertBalancedJournalLines([
        { debit: "100.00", credit: "0.00", currency: "THB" },
        { debit: "0.00", credit: "100.00", currency: "USD" },
      ])
    ).toThrow(ValidationError);
  });
});

import { describe, expect, it } from "vitest";
import { ValidationError } from "@/lib/errors";
import { sumMinorUnits, toMinorUnits } from "@/lib/money";
import {
  calculateExpenseShares,
  calculateSettlementSummary,
} from "@/modules/settlements/split-calculator";

describe("Deterministic Expense Split Engine", () => {
  it("splits indivisible amounts equally with exact satang rounding", () => {
    const shares = calculateExpenseShares("100.00", "EQUAL", [
      { userId: "u-3" },
      { userId: "u-1" },
      { userId: "u-2" },
    ]);

    expect(shares.map((s) => [s.userId, s.shareAmount])).toEqual([
      ["u-1", "33.34"],
      ["u-2", "33.33"],
      ["u-3", "33.33"],
    ]);

    const total = sumMinorUnits(shares.map((s) => toMinorUnits(s.shareAmount)));
    expect(total).toBe(BigInt(10000));
  });

  it("splits by percentage with largest-remainder rounding and rejects != 100%", () => {
    const shares = calculateExpenseShares("100.00", "PERCENTAGE", [
      { userId: "u-a", percent: "33.34" },
      { userId: "u-b", percent: "33.33" },
      { userId: "u-c", percent: "33.33" },
    ]);
    const total = sumMinorUnits(shares.map((s) => toMinorUnits(s.shareAmount)));
    expect(total).toBe(BigInt(10000));

    expect(() =>
      calculateExpenseShares("100.00", "PERCENTAGE", [
        { userId: "u-a", percent: "60" },
        { userId: "u-b", percent: "30" },
      ])
    ).toThrow(ValidationError);
  });

  it("splits by custom amounts and rejects sum mismatch", () => {
    const shares = calculateExpenseShares("500.00", "CUSTOM", [
      { userId: "u-a", customAmount: "300.00" },
      { userId: "u-b", customAmount: "200.00" },
    ]);
    expect(shares).toHaveLength(2);

    expect(() =>
      calculateExpenseShares("500.00", "CUSTOM", [
        { userId: "u-a", customAmount: "300.00" },
        { userId: "u-b", customAmount: "199.99" },
      ])
    ).toThrow(ValidationError);
  });
});

describe("Settlement Netting Calculator", () => {
  it("nets multi-member out-of-pocket expenses and confirmed settlements cleanly", () => {
    const summary = calculateSettlementSummary({
      memberUserIds: ["u-a", "u-b", "u-c"],
      sharedExpenses: [
        {
          paidByUserId: "u-a",
          amount: "300.00",
          shares: [
            { userId: "u-a", shareAmount: "100.00" },
            { userId: "u-b", shareAmount: "100.00" },
            { userId: "u-c", shareAmount: "100.00" },
          ],
        },
        {
          paidByUserId: "u-b",
          amount: "60.00",
          shares: [
            { userId: "u-a", shareAmount: "20.00" },
            { userId: "u-b", shareAmount: "20.00" },
            { userId: "u-c", shareAmount: "20.00" },
          ],
        },
      ],
      confirmedSettlements: [
        { fromUserId: "u-c", toUserId: "u-a", amount: "100.00" },
      ],
    });

    // Before settlement: A = +180, B = -60, C = -120
    // After C pays A 100: A = +80, B = -60, C = -20
    const byId = new Map(summary.memberBalances.map((m) => [m.userId, m]));
    expect(byId.get("u-a")?.netBalance).toBe("80.00");
    expect(byId.get("u-b")?.netBalance).toBe("-60.00");
    expect(byId.get("u-c")?.netBalance).toBe("-20.00");

    // Net sum invariant MUST equal 0.00
    const netSum = sumMinorUnits(
      summary.memberBalances.map((m) => toMinorUnits(m.netBalance))
    );
    expect(netSum).toBe(BigInt(0));

    // Suggested transfers settle all debts
    expect(summary.suggestedTransfers).toEqual([
      { fromUserId: "u-b", toUserId: "u-a", amount: "60.00" },
      { fromUserId: "u-c", toUserId: "u-a", amount: "20.00" },
    ]);
  });
});

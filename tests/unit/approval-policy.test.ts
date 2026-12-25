import { describe, expect, it } from "vitest";
import { computeRequiredApprovals } from "@/modules/approvals/approval-policy";

describe("Approval Policy Thresholds", () => {
  const defaultThresholdPolicy = {
    approvalMode: "THRESHOLD" as const,
    requireSeparationOfDuties: true,
    managerApprovalLimit: "1000.00",
    singleApproverLimit: "5000.00",
  };

  it("returns 0 for NONE mode regardless of amount", () => {
    expect(
      computeRequiredApprovals("99999.00", {
        ...defaultThresholdPolicy,
        approvalMode: "NONE",
      })
    ).toBe(0);
  });

  it("enforces 0 / 1 / 2 approvers according to THRESHOLD limits", () => {
    expect(computeRequiredApprovals("1000.00", defaultThresholdPolicy)).toBe(0);
    expect(computeRequiredApprovals("1000.01", defaultThresholdPolicy)).toBe(1);
    expect(computeRequiredApprovals("5000.00", defaultThresholdPolicy)).toBe(1);
    expect(computeRequiredApprovals("5000.01", defaultThresholdPolicy)).toBe(2);
  });

  it("enforces 1 or 2 approvers for ALL mode", () => {
    const allPolicy = {
      ...defaultThresholdPolicy,
      approvalMode: "ALL" as const,
    };
    expect(computeRequiredApprovals("50.00", allPolicy)).toBe(1);
    expect(computeRequiredApprovals("5000.00", allPolicy)).toBe(1);
    expect(computeRequiredApprovals("5000.01", allPolicy)).toBe(2);
  });
});

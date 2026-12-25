import { toMinorUnits } from "@/lib/money";

export interface ApprovalPolicyConfig {
  approvalMode: "NONE" | "THRESHOLD" | "ALL";
  requireSeparationOfDuties: boolean;
  managerApprovalLimit: string;
  singleApproverLimit: string;
}

/**
 * Computes required approver count based on fund policy thresholds.
 * Default spec thresholds:
 * - 0 .. managerApprovalLimit (1,000): 0 (manager posts directly)
 * - managerApprovalLimit < amount <= singleApproverLimit (5,000): 1 approver
 * - amount > singleApproverLimit: 2 approvers
 */
export function computeRequiredApprovals(
  amount: string,
  policy: ApprovalPolicyConfig
): number {
  if (policy.approvalMode === "NONE") {
    return 0;
  }

  const amountMinor = toMinorUnits(amount);
  const managerLimitMinor = toMinorUnits(policy.managerApprovalLimit);
  const singleApproverLimitMinor = toMinorUnits(policy.singleApproverLimit);

  if (policy.approvalMode === "ALL") {
    return amountMinor > singleApproverLimitMinor ? 2 : 1;
  }

  // THRESHOLD mode
  if (amountMinor <= managerLimitMinor) {
    return 0;
  }
  if (amountMinor <= singleApproverLimitMinor) {
    return 1;
  }
  return 2;
}

import { ValidationError } from "@/lib/errors";
import {
  fromMinorUnits,
  toMinorUnits,
  toPositiveMinorUnits,
} from "@/lib/money";

export type ActiveSplitMethod = "EQUAL" | "PERCENTAGE" | "CUSTOM";

export interface SplitParticipantInput {
  userId: string;
  percent?: string | number | null;
  customAmount?: string | number | null;
}

export interface ComputedExpenseShare {
  userId: string;
  splitMethod: ActiveSplitMethod;
  weightOrPercent: string | null;
  shareAmount: string;
}

function parsePercentToBasisPoints(raw: string | number | null | undefined): bigint {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    throw new ValidationError("กรุณาระบุสัดส่วนเปอร์เซ็นต์ให้ครบทุกคน");
  }
  const str = String(raw).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(str)) {
    throw new ValidationError("สัดส่วนเปอร์เซ็นต์ต้องเป็นตัวเลขทศนิยมไม่เกิน 2 ตำแหน่ง");
  }
  const [whole = "0", frac = ""] = str.split(".");
  const bps = BigInt(whole) * BigInt(100) + BigInt(frac.padEnd(2, "0"));
  if (bps <= BigInt(0)) {
    throw new ValidationError("สัดส่วนเปอร์เซ็นต์ของแต่ละคนต้องมากกว่า 0");
  }
  return bps;
}

/**
 * Deterministic exact-satang expense split calculator.
 * Guarantees SUM(shareAmount) === totalAmount in all cases.
 */
export function calculateExpenseShares(
  totalAmount: string,
  method: ActiveSplitMethod,
  participants: ReadonlyArray<SplitParticipantInput>
): ComputedExpenseShare[] {
  const totalMinor = toPositiveMinorUnits(totalAmount);

  if (participants.length === 0) {
    throw new ValidationError("กรุณาเลือกผู้ร่วมหารอย่างน้อย 1 คน");
  }

  const seen = new Set<string>();
  for (const p of participants) {
    if (seen.has(p.userId)) {
      throw new ValidationError("มีรายชื่อผู้ร่วมหารซ้ำกัน");
    }
    seen.add(p.userId);
  }

  const sorted = [...participants].sort((a, b) =>
    a.userId.localeCompare(b.userId)
  );

  if (method === "EQUAL") {
    const count = BigInt(sorted.length);
    const base = totalMinor / count;
    const remainder = totalMinor % count;

    if (base === BigInt(0) && remainder < count) {
      throw new ValidationError(
        "ยอดเงินน้อยเกินกว่าที่จะแบ่งให้ผู้เข้าร่วมทุกคนมากกว่า 0.00 บาท"
      );
    }

    return sorted.map((p, index) => {
      const minor = base + (BigInt(index) < remainder ? BigInt(1) : BigInt(0));
      return {
        userId: p.userId,
        splitMethod: "EQUAL",
        weightOrPercent: null,
        shareAmount: fromMinorUnits(minor),
      };
    });
  }

  if (method === "PERCENTAGE") {
    const withBps = sorted.map((p) => ({
      userId: p.userId,
      bps: parsePercentToBasisPoints(p.percent),
    }));

    const totalBps = withBps.reduce((sum, item) => sum + item.bps, BigInt(0));
    if (totalBps !== BigInt(10000)) {
      throw new ValidationError(
        `ผลรวมสัดส่วนเปอร์เซ็นต์ต้องเท่ากับ 100.00% (ปัจจุบันรวมได้ ${(Number(totalBps) / 100).toFixed(2)}%)`
      );
    }

    const baseAlloc = withBps.map((item) => {
      const numerator = totalMinor * item.bps;
      const floored = numerator / BigInt(10000);
      const fracRem = numerator % BigInt(10000);
      return {
        userId: item.userId,
        bps: item.bps,
        minor: floored,
        fracRem,
      };
    });

    const allocatedSum = baseAlloc.reduce(
      (sum, item) => sum + item.minor,
      BigInt(0)
    );
    let leftover = totalMinor - allocatedSum;

    // Deterministic largest-remainder method (tie-broken by userId)
    const byRemainder = [...baseAlloc].sort((a, b) => {
      if (a.fracRem !== b.fracRem) {
        return a.fracRem > b.fracRem ? -1 : 1;
      }
      return a.userId.localeCompare(b.userId);
    });

    for (const item of byRemainder) {
      if (leftover <= BigInt(0)) break;
      item.minor += BigInt(1);
      leftover -= BigInt(1);
    }

    const finalByUserId = new Map(baseAlloc.map((i) => [i.userId, i]));
    return sorted.map((p) => {
      const item = finalByUserId.get(p.userId)!;
      if (item.minor <= BigInt(0)) {
        throw new ValidationError("ส่วนแบ่งของสมาชิกแต่ละคนต้องมากกว่า 0.00 บาท");
      }
      return {
        userId: p.userId,
        splitMethod: "PERCENTAGE",
        weightOrPercent: (Number(item.bps) / 100).toFixed(4),
        shareAmount: fromMinorUnits(item.minor),
      };
    });
  }

  // CUSTOM
  let sumMinor = BigInt(0);
  const results = sorted.map((p) => {
    if (
      p.customAmount === null ||
      p.customAmount === undefined ||
      String(p.customAmount).trim() === ""
    ) {
      throw new ValidationError("กรุณากรอกจำนวนเงินส่วนแบ่งให้ครบทุกคน");
    }
    const minor = toPositiveMinorUnits(p.customAmount);
    sumMinor += minor;
    return {
      userId: p.userId,
      splitMethod: "CUSTOM" as const,
      weightOrPercent: null,
      shareAmount: fromMinorUnits(minor),
    };
  });

  if (sumMinor !== totalMinor) {
    throw new ValidationError(
      `ผลรวมส่วนแบ่ง (${fromMinorUnits(sumMinor)}) ต้องเท่ากับยอดรายจ่าย (${fromMinorUnits(totalMinor)}) พอดี`
    );
  }

  return results;
}

export interface NetBalanceMember {
  userId: string;
  paidOutOfPocket: string;
  shareTotal: string;
  settlementPaid: string;
  settlementReceived: string;
  // Positive = others owe this user; Negative = this user owes others
  netBalance: string;
}

export interface SuggestedTransfer {
  fromUserId: string;
  toUserId: string;
  amount: string;
}

export function calculateSettlementSummary(params: {
  memberUserIds: string[];
  sharedExpenses: ReadonlyArray<{
    paidByUserId: string;
    amount: string;
    shares: ReadonlyArray<{ userId: string; shareAmount: string }>;
  }>;
  confirmedSettlements: ReadonlyArray<{
    fromUserId: string;
    toUserId: string;
    amount: string;
  }>;
}): {
  memberBalances: NetBalanceMember[];
  suggestedTransfers: SuggestedTransfer[];
} {
  const userSet = new Set(params.memberUserIds);
  for (const exp of params.sharedExpenses) {
    userSet.add(exp.paidByUserId);
    for (const s of exp.shares) userSet.add(s.userId);
  }
  for (const st of params.confirmedSettlements) {
    userSet.add(st.fromUserId);
    userSet.add(st.toUserId);
  }

  const paidMap = new Map<string, bigint>();
  const shareMap = new Map<string, bigint>();
  const settledPaidMap = new Map<string, bigint>();
  const settledRecvMap = new Map<string, bigint>();

  for (const uid of userSet) {
    paidMap.set(uid, BigInt(0));
    shareMap.set(uid, BigInt(0));
    settledPaidMap.set(uid, BigInt(0));
    settledRecvMap.set(uid, BigInt(0));
  }

  for (const exp of params.sharedExpenses) {
    if (exp.shares.length === 0) continue;
    const expMinor = toMinorUnits(exp.amount);
    paidMap.set(
      exp.paidByUserId,
      (paidMap.get(exp.paidByUserId) ?? BigInt(0)) + expMinor
    );
    for (const s of exp.shares) {
      const shareMinor = toMinorUnits(s.shareAmount);
      shareMap.set(s.userId, (shareMap.get(s.userId) ?? BigInt(0)) + shareMinor);
    }
  }

  for (const st of params.confirmedSettlements) {
    const minor = toMinorUnits(st.amount);
    settledPaidMap.set(
      st.fromUserId,
      (settledPaidMap.get(st.fromUserId) ?? BigInt(0)) + minor
    );
    settledRecvMap.set(
      st.toUserId,
      (settledRecvMap.get(st.toUserId) ?? BigInt(0)) + minor
    );
  }

  const memberBalances: NetBalanceMember[] = [];
  const debtors: Array<{ userId: string; amount: bigint }> = [];
  const creditors: Array<{ userId: string; amount: bigint }> = [];

  for (const userId of [...userSet].sort()) {
    const paid = paidMap.get(userId) ?? BigInt(0);
    const share = shareMap.get(userId) ?? BigInt(0);
    const sPaid = settledPaidMap.get(userId) ?? BigInt(0);
    const sRecv = settledRecvMap.get(userId) ?? BigInt(0);
    const net = paid - share + sPaid - sRecv;

    memberBalances.push({
      userId,
      paidOutOfPocket: fromMinorUnits(paid),
      shareTotal: fromMinorUnits(share),
      settlementPaid: fromMinorUnits(sPaid),
      settlementReceived: fromMinorUnits(sRecv),
      netBalance: fromMinorUnits(net),
    });

    if (net < BigInt(0)) {
      debtors.push({ userId, amount: -net });
    } else if (net > BigInt(0)) {
      creditors.push({ userId, amount: net });
    }
  }

  // Greedy netting sorted by largest amount first (deterministic tie-break by userId)
  debtors.sort((a, b) =>
    a.amount !== b.amount
      ? a.amount > b.amount
        ? -1
        : 1
      : a.userId.localeCompare(b.userId)
  );
  creditors.sort((a, b) =>
    a.amount !== b.amount
      ? a.amount > b.amount
        ? -1
        : 1
      : a.userId.localeCompare(b.userId)
  );

  const suggestedTransfers: SuggestedTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i]!;
    const creditor = creditors[j]!;
    const transfer =
      debtor.amount < creditor.amount ? debtor.amount : creditor.amount;

    if (transfer > BigInt(0)) {
      suggestedTransfers.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amount: fromMinorUnits(transfer),
      });
    }

    debtor.amount -= transfer;
    creditor.amount -= transfer;

    if (debtor.amount === BigInt(0)) i += 1;
    if (creditor.amount === BigInt(0)) j += 1;
  }

  return { memberBalances, suggestedTransfers };
}

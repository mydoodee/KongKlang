import { describe, expect, it } from "vitest";
import {
  buildFundReportCsv,
  buildFundReportXlsx,
  sanitizeSpreadsheetCell,
} from "@/modules/reports/export.builder";
import {
  computeVarianceMinor,
  type FundReportDTO,
} from "@/modules/reports/reports.service";
import {
  closeFundSchema,
  reportQuerySchema,
} from "@/modules/reports/reports.validation";

function makeSampleReport(): FundReportDTO {
  return {
    generatedAt: "2026-12-25T13:00:00.000Z",
    range: { from: "2026-12-01", to: "2026-12-31" },
    fund: {
      id: "fund-1",
      organizationId: "org-1",
      organizationName: "ทริปเชียงใหม่",
      code: "CNX-2026",
      name: "กองกลางทริปเหนือ",
      mode: "HYBRID",
      type: "TRIP",
      currency: "THB",
      status: "ACTIVE",
    },
    summary: {
      confirmedBalance: "3800.00",
      totalConfirmedIn: "5000.00",
      totalConfirmedOut: "1200.00",
      periodIn: "5000.00",
      periodOut: "1200.00",
      periodNet: "3800.00",
      postedTransactionCount: 2,
      pendingContributionCount: 0,
      pendingExpenseCount: 0,
    },
    byCategory: [
      {
        categoryId: "cat-1",
        categoryName: "อาหารและเครื่องดื่ม",
        color: "#D96C91",
        totalAmount: "1200.00",
        percentOfExpenses: 100,
        count: 1,
      },
    ],
    byMember: [
      {
        userId: "u-1",
        displayName: "มินตรา",
        contributedAmount: "5000.00",
        fundExpenseAmount: "1200.00",
        outOfPocketAmount: "0.00",
        shareAmount: "0.00",
        settlementPaid: "0.00",
        settlementReceived: "0.00",
        netSettlementBalance: "0.00",
      },
    ],
    byPeriod: [
      {
        periodKey: "2026-12-25",
        label: "2026-12-25",
        inAmount: "5000.00",
        outAmount: "1200.00",
        netAmount: "3800.00",
      },
    ],
    pendingItems: [],
    settlements: {
      memberBalances: [],
      suggestedTransfers: [],
      records: [],
      totalUnsettledAmount: "0.00",
    },
    transactions: [
      {
        id: "tx-1",
        referenceNumber: "KK-20261225-ABC123",
        type: "EXPENSE",
        amount: "1200.00",
        currency: "THB",
        description: "=HYPERLINK(\"http://evil\") ค่าอาหาร",
        occurredAt: "2026-12-25T10:00:00.000Z",
        postedAt: "2026-12-25T10:00:00.000Z",
        postedByName: "มินตรา",
        reversalReason: null,
      },
    ],
    closing: null,
  };
}

describe("Phase 4 reports, reconciliation, and export builders", () => {
  it("computes exact satang cash reconciliation variance without float errors", () => {
    expect(computeVarianceMinor("3800.00", "3800.00")).toBe(BigInt(0));
    expect(computeVarianceMinor("3800.10", "3800.00")).toBe(BigInt(10));
    expect(computeVarianceMinor("3799.55", "3800.00")).toBe(BigInt(-45));
  });

  it("neutralizes spreadsheet formula injection payloads", () => {
    expect(sanitizeSpreadsheetCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(sanitizeSpreadsheetCell("+1+1")).toBe("'+1+1");
    expect(sanitizeSpreadsheetCell("-cmd|' /C calc'!A0")).toBe(
      "'-cmd|' /C calc'!A0"
    );
    expect(sanitizeSpreadsheetCell("@SUM(1,1)")).toBe("'@SUM(1,1)");
    expect(sanitizeSpreadsheetCell("ค่าอาหาร 1,200 บาท")).toBe(
      "ค่าอาหาร 1,200 บาท"
    );
  });

  it("generates UTF-8 BOM CSV with escaped values and Thai content", () => {
    const csvBuf = buildFundReportCsv(makeSampleReport());
    // UTF-8 BOM check
    expect(csvBuf[0]).toBe(0xef);
    expect(csvBuf[1]).toBe(0xbb);
    expect(csvBuf[2]).toBe(0xbf);

    const text = csvBuf.subarray(3).toString("utf8");
    expect(text).toContain("กองกลางทริปเหนือ (CNX-2026)");
    expect(text).toContain("3800.00");
    // Formula injection must be prefixed with apostrophe
    expect(text).toContain("'=HYPERLINK(");
  });

  it("generates a valid multi-sheet OOXML .xlsx ZIP archive", () => {
    const xlsxBuf = buildFundReportXlsx(makeSampleReport());
    // Standard ZIP Local File Header signature: PK\x03\x04
    expect(xlsxBuf[0]).toBe(0x50);
    expect(xlsxBuf[1]).toBe(0x4b);
    expect(xlsxBuf[2]).toBe(0x03);
    expect(xlsxBuf[3]).toBe(0x04);

    // ZIP directory filenames must include workbook and all 5 sheets
    const rawAscii = xlsxBuf.toString("latin1");
    expect(rawAscii).toContain("[Content_Types].xml");
    expect(rawAscii).toContain("xl/workbook.xml");
    expect(rawAscii).toContain("xl/worksheets/sheet1.xml");
    expect(rawAscii).toContain("xl/worksheets/sheet5.xml");
  });

  it("validates report date range and closing input schemas", () => {
    expect(
      reportQuerySchema.safeParse({ from: "2026-12-31", to: "2026-12-01" })
        .success
    ).toBe(false);
    expect(
      reportQuerySchema.safeParse({ from: "2026-12-01", to: "2026-12-31" })
        .success
    ).toBe(true);
    expect(
      closeFundSchema.safeParse({ actualCashBalance: "1500.25" }).success
    ).toBe(true);
    expect(
      closeFundSchema.safeParse({ actualCashBalance: "1500.259" }).success
    ).toBe(false);
  });
});

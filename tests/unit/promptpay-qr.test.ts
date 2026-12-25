import { describe, expect, it } from "vitest";
import {
  buildPromptPayQrPayload,
  computeCrc16Ccitt,
  detectPromptPayTarget,
} from "@/lib/promptpay-qr";
import { parseThaiSlipQrPayload } from "@/lib/thai-slip-qr";

describe("Thai PromptPay EMVCo QR generator", () => {
  it("computes standard CRC16-CCITT check value for '123456789' = 29B1", () => {
    expect(computeCrc16Ccitt("123456789")).toBe("29B1");
  });

  it("detects Thai mobile PromptPay, National ID, e-Wallet, and ignores regular bank accounts", () => {
    expect(detectPromptPayTarget("081-234-5678")).toMatchObject({
      kind: "MOBILE",
      subTag: "01",
      formattedValue: "0066812345678",
    });
    expect(detectPromptPayTarget("1-1007-01234-56-7")).toMatchObject({
      kind: "NATIONAL_ID",
      subTag: "02",
      formattedValue: "1100701234567",
    });
    expect(detectPromptPayTarget("140000123456789")).toMatchObject({
      kind: "EWALLET",
      subTag: "03",
    });
    // Regular KBank 10-digit account does not start with 06/08/09 -> not PromptPay
    expect(detectPromptPayTarget("123-4-56789-0")).toBeNull();
  });

  it("generates valid EMVCo PromptPay QR with exact amount (2500.00) round-trippable by parser", () => {
    const built = buildPromptPayQrPayload({
      accountNo: "081-234-5678",
      amount: "2500",
    });
    expect(built).not.toBeNull();
    expect(built!.amount).toBe("2500.00");
    expect(built!.payload).toContain("000201010212");
    expect(built!.payload).toContain("A000000677010111");
    expect(built!.payload).toContain("01130066812345678");
    expect(built!.payload).toContain("54072500.00");
    expect(built!.payload).toContain("5802TH6304");

    // Verify CRC16 matches tail 4 chars
    const body = built!.payload.slice(0, -4);
    const crc = built!.payload.slice(-4);
    expect(computeCrc16Ccitt(body)).toBe(crc);

    // Round-trip through our PromptPay QR parser
    const parsed = parseThaiSlipQrPayload(built!.payload);
    expect(parsed.kind).toBe("PROMPTPAY_QR");
    expect(parsed.amount).toBe("2500.00");
  });

  it("generates static PromptPay QR when amount is omitted (legacy/custom mode)", () => {
    const built = buildPromptPayQrPayload({
      accountNo: "0891112222",
      amount: null,
    });
    expect(built).not.toBeNull();
    expect(built!.amount).toBeNull();
    expect(built!.payload).toContain("000201010211");
    expect(built!.payload).not.toContain("540");
  });
});

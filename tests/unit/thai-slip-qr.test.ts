import { describe, expect, it } from "vitest";
import { parseThaiSlipQrPayload } from "@/lib/thai-slip-qr";

describe("Thai Bank Slip Mini-QR & PromptPay QR parser", () => {
  it("parses KBank Thai Bank Slip Mini-QR (bank 004 + transaction reference)", () => {
    // Sub-TLV: 00 06 000001 + 01 03 004 + 02 18 016150105302700201 => length 39
    const sub = "000600000101030040218016150105302700201";
    const payload = `00${String(sub.length).padStart(2, "0")}${sub}5102TH9104ABCD`;

    const parsed = parseThaiSlipQrPayload(payload);
    expect(parsed.kind).toBe("THAI_BANK_SLIP");
    expect(parsed.isVerifiedThaiSlipQr).toBe(true);
    expect(parsed.bankCode).toBe("004");
    expect(parsed.bankName).toContain("กสิกรไทย");
    expect(parsed.referenceNo).toBe("016150105302700201");
  });

  it("parses SCB Thai Bank Slip Mini-QR (bank 014)", () => {
    const sub = "000600000101030140212202612250001";
    const payload = `00${String(sub.length).padStart(2, "0")}${sub}5102TH91041234`;

    const parsed = parseThaiSlipQrPayload(payload);
    expect(parsed.kind).toBe("THAI_BANK_SLIP");
    expect(parsed.isVerifiedThaiSlipQr).toBe(true);
    expect(parsed.bankCode).toBe("014");
    expect(parsed.bankName).toContain("ไทยพาณิชย์");
    expect(parsed.referenceNo).toBe("202612250001");
  });

  it("extracts amount from Thai PromptPay QR payload (tag 54)", () => {
    const payload = "00020101021253037645406450.505802TH6304ABCD";
    const parsed = parseThaiSlipQrPayload(payload);
    expect(parsed.kind).toBe("PROMPTPAY_QR");
    expect(parsed.amount).toBe("450.50");
  });

  it("handles non-slip/garbage QR safely", () => {
    const parsed = parseThaiSlipQrPayload("https://example.com/not-a-slip");
    expect(parsed.kind).toBe("UNKNOWN");
    expect(parsed.isVerifiedThaiSlipQr).toBe(false);
    expect(parsed.amount).toBeNull();
  });
});

/**
 * Parser for Thai Bank Slip Verification Mini-QR (BOT Standard / EMVCo TLV)
 * and Thai PromptPay Payment QR codes.
 *
 * Thai Bank Slip Mini-QR format:
 *   Tag 00: Sub-TLV containing:
 *     - Tag 00: Payload Format Indicator ("000001")
 *     - Tag 01: Sending Bank Code (3 digits, e.g., "004" = KBank, "014" = SCB)
 *     - Tag 02: Transaction Reference (e.g., "016150105302700201")
 *   Tag 51: Country Code ("TH")
 *   Tag 91: CRC16
 *
 * PromptPay QR format:
 *   Tag 00: "01"
 *   Tag 54: Transaction Amount (when static/dynamic amount is embedded)
 *   Tag 58: "TH"
 */

export const THAI_BANK_NAMES: Record<string, string> = {
  "002": "ธนาคารกรุงเทพ (BBL)",
  "004": "ธนาคารกสิกรไทย (KBank)",
  "006": "ธนาคารกรุงไทย (KTB)",
  "011": "ธนาคารทหารไทยธนชาต (ttb)",
  "014": "ธนาคารไทยพาณิชย์ (SCB)",
  "017": "ซิตี้แบงก์ (Citi)",
  "020": "สแตนดาร์ดชาร์เตอร์ด (SCBT)",
  "022": "ซีไอเอ็มบี ไทย (CIMB)",
  "024": "ธนาคารยูโอบี (UOB)",
  "025": "ธนาคารกรุงศรีอยุธยา (Krungsri)",
  "030": "ธนาคารออมสิน (GSB)",
  "033": "ธนาคารอาคารสงเคราะห์ (GHB)",
  "034": "ธ.ก.ส. (BAAC)",
  "065": "ธนชาต (TBANK)",
  "066": "ธนาคารอิสลามฯ (IBANK)",
  "067": "ธนาคารทิสโก้ (TISCO)",
  "069": "ธนาคารเกียรตินาคินภัทร (KKP)",
  "070": "ธนาคารไอซีบีซี (ICBC)",
  "071": "ธนาคารไทยเครดิต (TCRB)",
  "073": "ธนาคารแลนด์ แอนด์ เฮ้าส์ (LH Bank)",
};

export interface ParsedThaiSlipQr {
  kind: "THAI_BANK_SLIP" | "PROMPTPAY_QR" | "UNKNOWN";
  isVerifiedThaiSlipQr: boolean;
  bankCode: string | null;
  bankName: string | null;
  referenceNo: string | null;
  amount: string | null;
  rawPayload: string;
}

export function parseEmvTlv(payload: string): Map<string, string> {
  const tags = new Map<string, string>();
  let index = 0;
  while (index + 4 <= payload.length) {
    const tag = payload.slice(index, index + 2);
    const lenStr = payload.slice(index + 2, index + 4);
    if (!/^\d{2}$/.test(lenStr)) break;
    const len = Number.parseInt(lenStr, 10);
    const start = index + 4;
    const end = start + len;
    if (end > payload.length) break;
    tags.set(tag, payload.slice(start, end));
    index = end;
  }
  return tags;
}

export function parseThaiSlipQrPayload(rawPayload: string): ParsedThaiSlipQr {
  const trimmed = rawPayload.trim();
  if (!trimmed) {
    return {
      kind: "UNKNOWN",
      isVerifiedThaiSlipQr: false,
      bankCode: null,
      bankName: null,
      referenceNo: null,
      amount: null,
      rawPayload: trimmed,
    };
  }

  const root = parseEmvTlv(trimmed);

  // 1. Thai Bank Slip Mini-QR: root Tag 00 contains sub-TLV starting with 0006000001
  const tag00 = root.get("00");
  if (tag00 && tag00.length >= 14) {
    const sub = parseEmvTlv(tag00);
    const formatId = sub.get("00");
    const bankCode = sub.get("01") ?? null;
    const referenceNo = sub.get("02") ?? null;

    if (formatId === "000001" && bankCode && referenceNo) {
      const normalizedBankCode = bankCode.padStart(3, "0");
      return {
        kind: "THAI_BANK_SLIP",
        isVerifiedThaiSlipQr: true,
        bankCode: normalizedBankCode,
        bankName:
          THAI_BANK_NAMES[normalizedBankCode] ??
          `ธนาคารรหัส ${normalizedBankCode}`,
        referenceNo,
        amount: null,
        rawPayload: trimmed,
      };
    }
  }

  // 2. PromptPay / Thai QR Payment (Tag 00 = "01", Tag 58 = "TH")
  if (tag00 === "01" && root.get("58") === "TH") {
    const rawAmount = root.get("54");
    const parsedAmount =
      rawAmount && /^\d+(?:\.\d{1,2})?$/.test(rawAmount)
        ? Number(rawAmount).toFixed(2)
        : null;
    return {
      kind: "PROMPTPAY_QR",
      isVerifiedThaiSlipQr: false,
      bankCode: null,
      bankName: "พร้อมเพย์ (PromptPay QR)",
      referenceNo: root.get("62") ?? null,
      amount: parsedAmount,
      rawPayload: trimmed,
    };
  }

  return {
    kind: "UNKNOWN",
    isVerifiedThaiSlipQr: false,
    bankCode: null,
    bankName: null,
    referenceNo: null,
    amount: null,
    rawPayload: trimmed,
  };
}

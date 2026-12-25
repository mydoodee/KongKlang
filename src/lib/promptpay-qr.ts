/**
 * Standards-compliant Thai PromptPay EMVCo QR Payload Generator (BOT Standard).
 *
 * Supports:
 * - Thai Mobile Number (10 digits starting with 06, 08, 09 -> Sub-tag 01: 0066xxxxxxxxx)
 * - Thai National ID / Tax ID (13 digits -> Sub-tag 02)
 * - PromptPay e-Wallet ID (15 digits -> Sub-tag 03)
 *
 * Includes exact CRC16-CCITT (False: poly 0x1021, init 0xFFFF) in Tag 63.
 */

export interface PromptPayTarget {
  kind: "MOBILE" | "NATIONAL_ID" | "EWALLET";
  subTag: "01" | "02" | "03";
  formattedValue: string;
  displayLabel: string;
}

function formatTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${tag}${len}${value}`;
}

/**
 * Computes CRC-16/CCITT-FALSE (polynomial 0x1021, initial value 0xFFFF, no xorout).
 * Required by EMVCo QR Code Specification (Tag 63).
 */
export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function detectPromptPayTarget(
  rawAccountNo: string | null | undefined
): PromptPayTarget | null {
  if (!rawAccountNo) return null;
  const digits = rawAccountNo.replace(/\D/g, "");

  // Thai mobile number: 10 digits starting with 06, 08, or 09 (or 11 digits starting with 66)
  if (digits.length === 10 && /^0[689]\d{8}$/.test(digits)) {
    return {
      kind: "MOBILE",
      subTag: "01",
      formattedValue: `0066${digits.slice(1)}`,
      displayLabel: `พร้อมเพย์เบอร์มือถือ (${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)})`,
    };
  }
  if (digits.length === 11 && /^66[689]\d{8}$/.test(digits)) {
    return {
      kind: "MOBILE",
      subTag: "01",
      formattedValue: `00${digits}`,
      displayLabel: `พร้อมเพย์เบอร์มือถือ (0${digits.slice(2, 4)}-${digits.slice(4, 7)}-${digits.slice(7)})`,
    };
  }

  // Thai National ID / Tax ID: 13 digits
  if (digits.length === 13) {
    return {
      kind: "NATIONAL_ID",
      subTag: "02",
      formattedValue: digits,
      displayLabel: `พร้อมเพย์เลขประจำตัว 13 หลัก`,
    };
  }

  // PromptPay e-Wallet ID: 15 digits
  if (digits.length === 15) {
    return {
      kind: "EWALLET",
      subTag: "03",
      formattedValue: digits,
      displayLabel: `พร้อมเพย์ e-Wallet 15 หลัก`,
    };
  }

  return null;
}

export function buildPromptPayQrPayload(params: {
  accountNo: string | null | undefined;
  amount?: string | number | null;
}): { payload: string; target: PromptPayTarget; amount: string | null } | null {
  const target = detectPromptPayTarget(params.accountNo);
  if (!target) return null;

  let normalizedAmount: string | null = null;
  if (params.amount !== null && params.amount !== undefined) {
    const cleaned = String(params.amount).replace(/[,฿\s]/g, "").trim();
    if (cleaned.length > 0 && /^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
      const numeric = Number(cleaned);
      if (Number.isFinite(numeric) && numeric > 0) {
        normalizedAmount = numeric.toFixed(2);
      }
    }
  }

  // Tag 29: Merchant Account Information (PromptPay Credit Transfer)
  const merchantInfo =
    formatTlv("00", "A000000677010111") +
    formatTlv(target.subTag, target.formattedValue);

  const parts: string[] = [
    formatTlv("00", "01"), // Payload Format Indicator
    formatTlv("01", normalizedAmount ? "12" : "11"), // 12 = Dynamic (with amount), 11 = Static
    formatTlv("29", merchantInfo),
    formatTlv("53", "764"), // THB (ISO 4217)
  ];

  if (normalizedAmount) {
    parts.push(formatTlv("54", normalizedAmount));
  }

  parts.push(formatTlv("58", "TH")); // Country Code

  const bodyWithoutCrc = `${parts.join("")}6304`;
  const crc = computeCrc16Ccitt(bodyWithoutCrc);

  return {
    payload: `${bodyWithoutCrc}${crc}`,
    target,
    amount: normalizedAmount,
  };
}

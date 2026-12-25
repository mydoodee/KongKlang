import { ValidationError } from "@/lib/errors";

/**
 * Exact integer minor-unit (Satang) money arithmetic.
 * NEVER uses JavaScript floating-point arithmetic for financial calculations.
 */

const AMOUNT_REGEX = /^-?\d+(?:\.\d{1,2})?$/;

export function toMinorUnits(amount: string | number): bigint {
  const raw = typeof amount === "number" ? amount.toFixed(2) : amount.trim();
  if (!AMOUNT_REGEX.test(raw)) {
    throw new ValidationError(
      "รูปแบบจำนวนเงินไม่ถูกต้อง ต้องเป็นตัวเลขทศนิยมไม่เกิน 2 ตำแหน่ง"
    );
  }

  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [wholePart = "0", fracPart = ""] = unsigned.split(".");
  const paddedFrac = fracPart.padEnd(2, "0");
  const minor = BigInt(wholePart) * BigInt(100) + BigInt(paddedFrac);
  return negative ? -minor : minor;
}

export function toPositiveMinorUnits(amount: string | number): bigint {
  const minor = toMinorUnits(amount);
  if (minor <= BigInt(0)) {
    throw new ValidationError("จำนวนเงินต้องมากกว่า 0.00");
  }
  return minor;
}

export function fromMinorUnits(minor: bigint): string {
  const negative = minor < BigInt(0);
  const abs = negative ? -minor : minor;
  const whole = abs / BigInt(100);
  const frac = (abs % BigInt(100)).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${frac}`;
}

export function sumMinorUnits(values: ReadonlyArray<bigint>): bigint {
  return values.reduce((acc, v) => acc + v, BigInt(0));
}

export interface JournalLineAmountInput {
  debit: string;
  credit: string;
  currency: string;
}

export function assertBalancedJournalLines(
  lines: ReadonlyArray<JournalLineAmountInput>
): { totalMinor: bigint; currency: string } {
  if (lines.length < 2) {
    throw new ValidationError("สมุดรายวันต้องมีอย่างน้อย 2 บรรทัด (Double-entry)");
  }

  const currency = lines[0]?.currency ?? "THB";
  let totalDebit = BigInt(0);
  let totalCredit = BigInt(0);

  for (const line of lines) {
    if (line.currency !== currency) {
      throw new ValidationError("ทุกบรรทัดในรายการบัญชีต้องใช้สกุลเงินเดียวกัน");
    }
    const debit = toMinorUnits(line.debit);
    const credit = toMinorUnits(line.credit);

    if (debit < BigInt(0) || credit < BigInt(0)) {
      throw new ValidationError("ยอดเดบิตและเครดิตต้องไม่ติดลบ");
    }
    if (debit > BigInt(0) && credit > BigInt(0)) {
      throw new ValidationError("หนึ่งบรรทัดบัญชีต้องมีเฉพาะเดบิตหรือเครดิตอย่างใดอย่างหนึ่ง");
    }
    if (debit === BigInt(0) && credit === BigInt(0)) {
      throw new ValidationError("บรรทัดบัญชีต้องมียอดมากกว่า 0.00");
    }

    totalDebit += debit;
    totalCredit += credit;
  }

  if (totalDebit !== totalCredit || totalDebit <= BigInt(0)) {
    throw new ValidationError("ยอดรวมเดบิตและเครดิตไม่สมดุล (Debit != Credit)");
  }

  return { totalMinor: totalDebit, currency };
}

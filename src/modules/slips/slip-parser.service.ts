import { and, eq, ilike, or } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { contributions, expenses, funds } from "@/db/schema";
import { logger } from "@/lib/logger";
import {
  parseThaiSlipQrPayload,
  type ParsedThaiSlipQr,
} from "@/lib/thai-slip-qr";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import { PERMISSIONS } from "@/modules/memberships/rbac.constants";

export interface ParsedSlipResultDTO {
  mode: "INCOME" | "EXPENSE";
  qrVerified: boolean;
  aiParsed: boolean;
  aiConfigured: boolean;
  aiError: string | null;
  isLikelySlip: boolean;
  duplicateDetected: boolean;
  duplicateWarning: string | null;
  recipientMatched: boolean | null;
  recipientWarning: string | null;
  amount: string | null;
  bankName: string | null;
  senderName: string | null;
  recipientName: string | null;
  referenceNo: string | null;
  occurredAt: string | null;
  occurredAtLocal: string | null;
  description: string | null;
  vendorName: string | null;
  memo: string | null;
  suggestedCategoryCode:
    | "FOOD"
    | "TRAVEL"
    | "STAY"
    | "SUPPLIES"
    | "ACTIVITY"
    | "OTHER"
    | null;
  summaryText: string;
}

interface GeminiSlipJson {
  is_slip_or_receipt?: boolean;
  amount?: string | number | null;
  bank_name?: string | null;
  sender_name?: string | null;
  recipient_name?: string | null;
  reference_no?: string | null;
  occurred_at?: string | null;
  memo?: string | null;
  description?: string | null;
  category_code?: string | null;
}

const VALID_CATEGORY_CODES = new Set([
  "FOOD",
  "TRAVEL",
  "STAY",
  "SUPPLIES",
  "ACTIVITY",
  "OTHER",
]);

function normalizeExtractedAmount(
  val: string | number | null | undefined
): string | null {
  if (val === null || val === undefined) return null;
  const cleaned = String(val).replace(/[,฿\s]/g, "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num.toFixed(2);
}

/**
 * Normalizes extracted ISO timestamp (fixes accidental Thai Buddhist Era years > 2400 -> CE)
 * and produces both full ISO-8601 UTC string and `YYYY-MM-DDTHH:mm` in Asia/Bangkok for datetime-local input.
 */
function normalizeExtractedDateTime(raw: string | null | undefined): {
  iso: string | null;
  localInput: string | null;
} {
  if (!raw || typeof raw !== "string") return { iso: null, localInput: null };
  let trimmed = raw.trim();
  if (!trimmed) return { iso: null, localInput: null };

  // Fix Buddhist Era year (e.g., 2569 -> 2026) if returned directly
  const yearMatch = trimmed.match(/^(\d{4})(-.*)$/);
  if (yearMatch) {
    const yr = Number(yearMatch[1]);
    if (yr >= 2500 && yr <= 2650) {
      trimmed = `${yr - 543}${yearMatch[2]}`;
    }
  }

  // Ensure timezone offset defaults to Asia/Bangkok (+07:00) if missing
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?$/.test(trimmed)) {
    trimmed = trimmed.replace(" ", "T") + "+07:00";
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return { iso: null, localInput: null };
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(parsed);

  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  const localInput = `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;

  return {
    iso: parsed.toISOString(),
    localInput,
  };
}

async function extractSlipWithGemini(
  imageBytes: Buffer,
  mimeType: string,
  mode: "INCOME" | "EXPENSE"
): Promise<{ data: GeminiSlipJson | null; error: string | null }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return { data: null, error: null };

  const sharedRules = `Important Thai slip rules:
- Thai bank slips often show Buddhist Era (พ.ศ.) dates like "25 ธ.ค. 68" (= 2025-12-25) or "25 ธ.ค. 69" (= 2026-12-25) or "2569" (= 2026). ALWAYS convert พ.ศ. to Gregorian CE year (subtract 543) in occurred_at!
- Return occurred_at in ISO-8601 format with +07:00 timezone, e.g. "2026-12-25T14:05:00+07:00".
- Return amount as a plain decimal string with 2 decimal places, e.g. "1500.00" (no commas, no currency symbol).
- Return strict JSON only without markdown fences.`;

  const prompt =
    mode === "INCOME"
      ? `You are an expert Thai bank transfer slip reader (KBank, SCB, BBL, KTB, Krungsri, ttb, GSB, PromptPay, TrueMoney).
Extract ALL visible details from this transfer slip as strict JSON:
{
  "is_slip_or_receipt": boolean,
  "amount": "string with 2 decimals like 1500.00 or null",
  "bank_name": "sending bank Thai name e.g. ธนาคารกสิกรไทย (KBank) or null",
  "sender_name": "sender full/masked name on slip or null",
  "recipient_name": "recipient full/masked name on slip or null",
  "reference_no": "transaction reference number (เลขที่รายการ) or null",
  "occurred_at": "ISO-8601 CE date-time with +07:00 or null",
  "memo": "บันทึกช่วยจำ / memo text if present or null",
  "description": "concise Thai summary like โอนจาก [sender_name] ([bank_name]) or null"
}
${sharedRules}`
      : `You are an expert Thai bank transfer slip & paper receipt OCR reader.
Extract ALL visible expense details from this slip or receipt as strict JSON:
{
  "is_slip_or_receipt": boolean,
  "amount": "total paid amount with 2 decimals like 450.00 or null",
  "bank_name": "bank name if transfer slip or null",
  "sender_name": "payer/sender name if visible or null",
  "recipient_name": "merchant, shop, or recipient name or null",
  "reference_no": "transaction/receipt reference number or null",
  "occurred_at": "ISO-8601 CE date-time with +07:00 or null",
  "memo": "memo or itemized summary if present or null",
  "description": "concise Thai expense description e.g. ค่าอาหาร [ร้าน] / จ่าย [ผู้รับ] or null",
  "category_code": "one of FOOD, TRAVEL, STAY, SUPPLIES, ACTIVITY, OTHER"
}
${sharedRules}`;

  try {
    const model = process.env.GEMINI_SLIP_MODEL?.trim() || "gemini-3.5-flash-lite";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: imageBytes.toString("base64"),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );

    if (!response.ok) {
      logger.warn("Gemini slip OCR returned non-OK status", {
        status: response.status,
      });
      if (response.status === 402) {
        return {
          data: null,
          error:
            "เครดิต Prepay ของ Gemini API Key หมด (402) — กรุณาเติมเครดิตหรือเปลี่ยนใช้ Free Tier API Key ใน AI Studio",
        };
      }
      if (response.status === 429) {
        return {
          data: null,
          error: "ใช้งาน AI อ่านสลิปเกินโควต้าชั่วคราว (429) กรุณาลองใหม่สักครู่หรือกรอกยอดเอง",
        };
      }
      return {
        data: null,
        error: `AI อ่านสลิปไม่ตอบสนอง (HTTP ${response.status}) กรุณากรอกยอดเอง`,
      };
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string; thought?: boolean }>;
        };
      }>;
    };
    const parts = payload.candidates?.[0]?.content?.parts ?? [];
    const rawText =
      parts.find((p) => !p.thought && typeof p.text === "string")?.text ??
      parts.find((p) => typeof p.text === "string")?.text;
    if (!rawText) return { data: null, error: null };

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return { data: JSON.parse(cleaned) as GeminiSlipJson, error: null };
  } catch (error) {
    logger.warn("Gemini slip OCR failed", { error });
    return { data: null, error: "ไม่สามารถเชื่อมต่อ AI อ่านสลิปได้ชั่วคราว" };
  }
}

export class SlipParserService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService()
  ) {}

  async parseSlip(params: {
    actorUserId: string;
    fundId: string;
    mode: "INCOME" | "EXPENSE";
    bytes: Buffer;
    mimeType: string;
    qrPayload?: string | null;
  }): Promise<ParsedSlipResultDTO> {
    const access = await this.permissions.assertFundPermission(
      params.actorUserId,
      params.fundId,
      PERMISSIONS.FUND_VIEW
    );

    const qrParsed: ParsedThaiSlipQr | null = params.qrPayload
      ? parseThaiSlipQrPayload(params.qrPayload)
      : null;

    const aiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const aiOutcome = aiConfigured
      ? await extractSlipWithGemini(params.bytes, params.mimeType, params.mode)
      : { data: null, error: null };
    const aiData = aiOutcome.data;
    const aiError = aiOutcome.error;

    const referenceNo =
      qrParsed?.referenceNo ??
      (aiData?.reference_no ? String(aiData.reference_no).trim() : null);
    const bankName =
      qrParsed?.bankName ??
      (aiData?.bank_name ? String(aiData.bank_name).trim() : null);
    const senderName = aiData?.sender_name
      ? String(aiData.sender_name).trim()
      : null;
    const recipientName = aiData?.recipient_name
      ? String(aiData.recipient_name).trim()
      : null;
    const memo = aiData?.memo ? String(aiData.memo).trim() : null;
    const amount =
      normalizeExtractedAmount(aiData?.amount) ?? qrParsed?.amount ?? null;
    const { iso: occurredAt, localInput: occurredAtLocal } =
      normalizeExtractedDateTime(aiData?.occurred_at);

    const rawCat = aiData?.category_code?.toUpperCase() ?? null;
    const suggestedCategoryCode =
      rawCat && VALID_CATEGORY_CODES.has(rawCat)
        ? (rawCat as ParsedSlipResultDTO["suggestedCategoryCode"])
        : null;

    const vendorName =
      params.mode === "EXPENSE" ? recipientName : senderName;

    let description: string | null = null;
    if (aiData?.description && String(aiData.description).trim()) {
      const base = String(aiData.description).trim();
      description =
        referenceNo && !base.includes(referenceNo)
          ? `${base} (Ref: ${referenceNo})`
          : base;
    } else if (qrParsed?.isVerifiedThaiSlipQr && bankName && referenceNo) {
      description = `${params.mode === "INCOME" ? "โอนเงินผ่าน" : "จ่ายผ่าน"} ${bankName} (Ref: ${referenceNo})`;
    }

    // Check duplicate slip reference within this fund (tenant-isolated)
    let duplicateDetected = false;
    let duplicateWarning: string | null = null;
    if (referenceNo && referenceNo.length >= 6) {
      const pattern = `%${referenceNo}%`;
      const [existingContrib, existingExpense] = await Promise.all([
        this.db
          .select({ id: contributions.id })
          .from(contributions)
          .where(
            and(
              eq(contributions.fundId, params.fundId),
              eq(contributions.organizationId, access.organizationId),
              ilike(contributions.note, pattern)
            )
          )
          .limit(1),
        this.db
          .select({ id: expenses.id })
          .from(expenses)
          .where(
            and(
              eq(expenses.fundId, params.fundId),
              eq(expenses.organizationId, access.organizationId),
              or(
                ilike(expenses.description, pattern),
                ilike(expenses.vendorName, pattern)
              )
            )
          )
          .limit(1),
      ]);

      if (existingContrib.length > 0 || existingExpense.length > 0) {
        duplicateDetected = true;
        duplicateWarning = `พบเลขอ้างอิงสลิป ${referenceNo} เคยถูกบันทึกในกลุ่มนี้แล้ว กรุณาตรวจสอบก่อนบันทึกซ้ำ`;
      }
    }

    // Check if INCOME slip recipient matches the group's configured receiving account (when set)
    let recipientMatched: boolean | null = null;
    let recipientWarning: string | null = null;
    if (params.mode === "INCOME") {
      const fundRows = await this.db
        .select({
          receivingAccountName: funds.receivingAccountName,
          receivingAccountNo: funds.receivingAccountNo,
        })
        .from(funds)
        .where(eq(funds.id, params.fundId))
        .limit(1);
      const configuredName = fundRows[0]?.receivingAccountName?.trim() ?? null;
      if (configuredName && recipientName) {
        const cleanConfigured = configuredName
          .toLowerCase()
          .replace(/^(นาย|นางสาว|นาง|น\.ส\.|mr\.?|mrs\.?|ms\.?)\s*/i, "")
          .replace(/\s+/g, " ")
          .trim();
        const cleanRecipient = recipientName
          .toLowerCase()
          .replace(/^(นาย|นางสาว|นาง|น\.ส\.|mr\.?|mrs\.?|ms\.?)\s*/i, "")
          .replace(/\s+/g, " ")
          .trim();
        const tokens = cleanConfigured
          .split(" ")
          .filter((t) => t.length >= 2);
        const matched =
          cleanRecipient.includes(cleanConfigured) ||
          cleanConfigured.includes(cleanRecipient) ||
          (tokens.length > 0 && tokens.some((t) => cleanRecipient.includes(t)));
        recipientMatched = matched;
        if (!matched) {
          recipientWarning = `ชื่อผู้รับบนสลิป (${recipientName}) อาจไม่ตรงกับบัญชีรับโอนที่ตั้งไว้ (${configuredName}) กรุณาตรวจสอบ`;
        }
      }
    }

    const qrVerified = Boolean(qrParsed?.isVerifiedThaiSlipQr);
    const aiParsed = Boolean(aiData);
    const isLikelySlip =
      qrVerified || Boolean(aiData?.is_slip_or_receipt) || Boolean(amount);

    let summaryText: string;
    if (qrVerified && amount) {
      summaryText = `ยืนยัน QR สลิป ${bankName} และดึงยอด ${amount} บาท ให้อัตโนมัติเรียบร้อยแล้ว`;
    } else if (aiParsed && amount) {
      summaryText = `อ่านข้อมูลจากสลิป/ใบเสร็จสำเร็จ ดึงยอด ${amount} บาท ให้อัตโนมัติแล้ว กรุณาตรวจสอบก่อนบันทึก`;
    } else if (qrVerified) {
      summaryText = `ยืนยัน QR สลิป ${bankName} (Ref: ${referenceNo}) แล้ว กรุณากรอกจำนวนเงินให้ตรงกับสลิป`;
    } else if (!aiConfigured) {
      summaryText =
        "แนบไฟล์สลิปพร้อมแล้ว (ตั้งค่า GEMINI_API_KEY เพื่อเปิดการดึงยอดเงินและเวลาอัตโนมัติ)";
    } else {
      summaryText =
        "ไม่พบจำนวนเงินที่ชัดเจนในภาพ กรุณาตรวจสอบและกรอกจำนวนเงินด้วยตนเอง";
    }

    return {
      mode: params.mode,
      qrVerified,
      aiParsed,
      aiConfigured,
      aiError,
      isLikelySlip,
      duplicateDetected,
      duplicateWarning,
      recipientMatched,
      recipientWarning,
      amount,
      bankName,
      senderName,
      recipientName,
      referenceNo,
      occurredAt,
      occurredAtLocal,
      description,
      vendorName,
      memo,
      suggestedCategoryCode,
      summaryText,
    };
  }
}

export function createSlipParserService(): SlipParserService {
  return new SlipParserService();
}

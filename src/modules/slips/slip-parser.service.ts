import { and, eq, ilike, or } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { contributions, expenses } from "@/db/schema";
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
  isLikelySlip: boolean;
  duplicateDetected: boolean;
  duplicateWarning: string | null;
  amount: string | null;
  bankName: string | null;
  referenceNo: string | null;
  occurredAt: string | null;
  description: string | null;
  vendorName: string | null;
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
  reference_no?: string | null;
  occurred_at?: string | null;
  description?: string | null;
  vendor_or_counterparty?: string | null;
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

function normalizeExtractedAmount(val: string | number | null | undefined): string | null {
  if (val === null || val === undefined) return null;
  const cleaned = String(val).replace(/[,฿\s]/g, "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num.toFixed(2);
}

async function extractSlipWithGemini(
  imageBytes: Buffer,
  mimeType: string,
  mode: "INCOME" | "EXPENSE"
): Promise<GeminiSlipJson | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const prompt =
    mode === "INCOME"
      ? `You are a Thai bank transfer slip reader. Inspect this image and extract transfer details as strict JSON only (no markdown):
{
  "is_slip_or_receipt": boolean,
  "amount": "string with 2 decimals like 1500.00 or null",
  "bank_name": "Thai bank name or null",
  "reference_no": "slip transaction reference number or null",
  "occurred_at": "ISO-8601 date-time with +07:00 or null",
  "vendor_or_counterparty": "sender name if visible or null",
  "description": "short Thai note like โอนจาก [ชื่อผู้โอน] ([ธนาคาร]) or null"
}`
      : `You are a Thai bank slip and receipt OCR reader. Inspect this slip or receipt image and extract expense details as strict JSON only (no markdown):
{
  "is_slip_or_receipt": boolean,
  "amount": "total paid amount with 2 decimals like 450.00 or null",
  "bank_name": "bank name if transfer slip or null",
  "reference_no": "slip/receipt reference number or null",
  "occurred_at": "ISO-8601 date-time with +07:00 or null",
  "vendor_or_counterparty": "merchant/shop/recipient name or null",
  "description": "short Thai expense description (e.g. ค่าอาหาร ร้าน..., ค่าน้ำมัน..., ค่าที่พัก...) or null",
  "category_code": "one of FOOD, TRAVEL, STAY, SUPPLIES, ACTIVITY, OTHER"
}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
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
      return null;
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return JSON.parse(cleaned) as GeminiSlipJson;
  } catch (error) {
    logger.warn("Gemini slip OCR failed", { error });
    return null;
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
    const aiData =
      params.mimeType !== "application/pdf" && aiConfigured
        ? await extractSlipWithGemini(params.bytes, params.mimeType, params.mode)
        : null;

    const referenceNo =
      qrParsed?.referenceNo ??
      (aiData?.reference_no ? String(aiData.reference_no).trim() : null);
    const bankName =
      qrParsed?.bankName ??
      (aiData?.bank_name ? String(aiData.bank_name).trim() : null);
    const amount =
      normalizeExtractedAmount(aiData?.amount) ?? qrParsed?.amount ?? null;

    const rawCat = aiData?.category_code?.toUpperCase() ?? null;
    const suggestedCategoryCode =
      rawCat && VALID_CATEGORY_CODES.has(rawCat)
        ? (rawCat as ParsedSlipResultDTO["suggestedCategoryCode"])
        : null;

    const vendorName = aiData?.vendor_or_counterparty
      ? String(aiData.vendor_or_counterparty).trim()
      : null;

    const description = aiData?.description
      ? String(aiData.description).trim()
      : qrParsed?.isVerifiedThaiSlipQr && bankName && referenceNo
        ? `${params.mode === "INCOME" ? "โอนเงินผ่าน" : "จ่ายผ่าน"} ${bankName} (Ref: ${referenceNo})`
        : null;

    // Check duplicate slip reference within this fund (never leaks cross-tenant data)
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

    const qrVerified = Boolean(qrParsed?.isVerifiedThaiSlipQr);
    const aiParsed = Boolean(aiData);
    const isLikelySlip =
      qrVerified || Boolean(aiData?.is_slip_or_receipt) || Boolean(amount);

    let summaryText: string;
    if (qrVerified && amount) {
      summaryText = `ตรวจสอบสลิปธนาคารไทยสำเร็จ (${bankName}) ดึงยอด ${amount} บาท ให้อัตโนมัติแล้ว`;
    } else if (aiParsed && amount) {
      summaryText = `อ่านข้อมูลจากสลิป/ใบเสร็จสำเร็จ ดึงยอด ${amount} บาท ให้อัตโนมัติแล้ว กรุณาตรวจสอบก่อนบันทึก`;
    } else if (qrVerified) {
      summaryText = `ยืนยัน QR สลิป ${bankName} (Ref: ${referenceNo}) แล้ว กรุณากรอกจำนวนเงินให้ตรงกับสลิป`;
    } else if (!aiConfigured) {
      summaryText =
        "แนบไฟล์สลิปพร้อมแล้ว (หากไม่พบ QR สลิปหรือต้องการดึงยอดเงินอัตโนมัติด้วย AI สามารถตั้งค่า GEMINI_API_KEY ได้)";
    } else {
      summaryText =
        "ไม่พบจำนวนเงินที่ชัดเจนในภาพ กรุณาตรวจสอบและกรอกจำนวนเงินด้วยตนเอง";
    }

    return {
      mode: params.mode,
      qrVerified,
      aiParsed,
      aiConfigured,
      isLikelySlip,
      duplicateDetected,
      duplicateWarning,
      amount,
      bankName,
      referenceNo,
      occurredAt: aiData?.occurred_at ? String(aiData.occurred_at) : null,
      description,
      vendorName,
      suggestedCategoryCode,
      summaryText,
    };
  }
}

export function createSlipParserService(): SlipParserService {
  return new SlipParserService();
}

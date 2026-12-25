import { toErrorResponse, ValidationError } from "@/lib/errors";
import { detectMimeFromMagicBytes, MAX_ATTACHMENT_BYTES } from "@/lib/file-security";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireApiUser } from "@/modules/auth/auth.guard";
import { createSlipParserService } from "@/modules/slips/slip-parser.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    enforceRateLimit("slip:parse", user.id, 40, 15 * 60 * 1000);

    const { fundId } = await context.params;
    const formData = await request.formData();
    const file = formData.get("file");
    const rawMode = formData.get("mode");
    const rawQr = formData.get("qrPayload");

    const mode = rawMode === "EXPENSE" ? "EXPENSE" : "INCOME";
    const qrPayload =
      typeof rawQr === "string" && rawQr.trim().length > 0
        ? rawQr.trim().slice(0, 1024)
        : null;

    if (!(file instanceof File)) {
      throw new ValidationError("กรุณาเลือกไฟล์สลิปหรือใบเสร็จ");
    }
    if (file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) {
      throw new ValidationError("ไฟล์ต้องมีขนาดไม่เกิน 5 MB");
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const detectedMime = detectMimeFromMagicBytes(bytes);
    if (!detectedMime) {
      throw new ValidationError(
        "รองรับเฉพาะไฟล์รูปภาพ JPEG, PNG, WebP หรือ PDF เท่านั้น"
      );
    }

    const result = await createSlipParserService().parseSlip({
      actorUserId: user.id,
      fundId,
      mode,
      bytes,
      mimeType: detectedMime,
      qrPayload,
    });

    return jsonOk({ parsed: result });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

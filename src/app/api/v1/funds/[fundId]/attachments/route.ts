import { z } from "zod";
import { toErrorResponse, ValidationError } from "@/lib/errors";
import { assertSameOrigin, getRequestMeta, jsonOk } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  createAttachmentsService,
  type AttachmentEntityType,
} from "@/modules/attachments/attachments.service";
import { requireApiUser } from "@/modules/auth/auth.guard";

const entitySchema = z.object({
  entityType: z.enum(["CONTRIBUTION", "EXPENSE", "TRANSACTION", "SETTLEMENT"]),
  entityId: z.string().uuid("รหัสรายการอ้างอิงไม่ถูกต้อง"),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ fundId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    assertSameOrigin(request);
    const user = await requireApiUser(request);
    enforceRateLimit("attachment:upload", user.id, 30, 15 * 60 * 1000);

    const { fundId } = await context.params;
    const formData = await request.formData();

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new ValidationError("กรุณาเลือกไฟล์หลักฐาน");
    }

    const parsed = entitySchema.parse({
      entityType: formData.get("entityType"),
      entityId: formData.get("entityId"),
    });

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const attachment = await createAttachmentsService().uploadAttachment(
      user.id,
      fundId,
      {
        entityType: parsed.entityType as AttachmentEntityType,
        entityId: parsed.entityId,
        fileName: file.name || "receipt",
        buffer,
      },
      { ipAddress: meta.ipAddress, userAgent: meta.userAgent }
    );

    return jsonOk({ attachment }, 201);
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

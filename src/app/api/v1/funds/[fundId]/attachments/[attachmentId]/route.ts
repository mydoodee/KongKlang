import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/errors";
import { getRequestMeta } from "@/lib/http";
import { createAttachmentsService } from "@/modules/attachments/attachments.service";
import { requireApiUser } from "@/modules/auth/auth.guard";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ fundId: string; attachmentId: string }> }
) {
  const meta = getRequestMeta(request);
  try {
    const user = await requireApiUser(request);
    const { fundId, attachmentId } = await context.params;

    const file = await createAttachmentsService().getPrivateAttachmentContent(
      user.id,
      fundId,
      attachmentId
    );

    const bodyInit: BodyInit = Buffer.isBuffer(file.body)
      ? new Uint8Array(file.body)
      : file.body;

    return new NextResponse(bodyInit, {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(file.sizeBytes),
        "Content-Disposition": `inline; filename="${file.fileName}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return toErrorResponse(error, meta.requestId);
  }
}

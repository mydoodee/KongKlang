import { get as getBlob, put as putBlob } from "@vercel/blob";
import { and, eq } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  attachments,
  contributions,
  expenses,
  settlements,
  transactions,
} from "@/db/schema";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { validateAttachmentBuffer } from "@/lib/file-security";
import {
  createAuditService,
  type AuditService,
} from "@/modules/audit/audit.service";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import { PERMISSIONS } from "@/modules/memberships/rbac.constants";

export type AttachmentEntityType =
  | "CONTRIBUTION"
  | "EXPENSE"
  | "TRANSACTION"
  | "SETTLEMENT";

export interface AttachmentMetadataDTO {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: "VERCEL_BLOB" | "POSTGRES_PRIVATE";
  downloadUrl: string;
  createdAt: string;
}

export class AttachmentsService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly audit: AuditService = createAuditService()
  ) {}

  private async assertEntityInFund(
    organizationId: string,
    fundId: string,
    entityType: AttachmentEntityType,
    entityId: string
  ): Promise<void> {
    if (entityType === "CONTRIBUTION") {
      const rows = await this.db
        .select({ id: contributions.id })
        .from(contributions)
        .where(
          and(
            eq(contributions.id, entityId),
            eq(contributions.fundId, fundId),
            eq(contributions.organizationId, organizationId)
          )
        )
        .limit(1);
      if (!rows[0]) {
        throw new NotFoundError("ไม่พบรายการเงินเข้าที่ต้องการแนบหลักฐาน");
      }
      return;
    }

    if (entityType === "EXPENSE") {
      const rows = await this.db
        .select({ id: expenses.id })
        .from(expenses)
        .where(
          and(
            eq(expenses.id, entityId),
            eq(expenses.fundId, fundId),
            eq(expenses.organizationId, organizationId)
          )
        )
        .limit(1);
      if (!rows[0]) {
        throw new NotFoundError("ไม่พบรายการรายจ่ายที่ต้องการแนบหลักฐาน");
      }
      return;
    }

    if (entityType === "SETTLEMENT") {
      const rows = await this.db
        .select({ id: settlements.id })
        .from(settlements)
        .where(
          and(
            eq(settlements.id, entityId),
            eq(settlements.fundId, fundId),
            eq(settlements.organizationId, organizationId)
          )
        )
        .limit(1);
      if (!rows[0]) {
        throw new NotFoundError("ไม่พบรายการชำระคืนที่ต้องการแนบหลักฐาน");
      }
      return;
    }

    const rows = await this.db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.id, entityId),
          eq(transactions.fundId, fundId),
          eq(transactions.organizationId, organizationId)
        )
      )
      .limit(1);
    if (!rows[0]) {
      throw new NotFoundError("ไม่พบรายการธุรกรรมที่ต้องการแนบหลักฐาน");
    }
  }

  async uploadAttachment(
    actorUserId: string,
    fundId: string,
    input: {
      entityType: AttachmentEntityType;
      entityId: string;
      fileName: string;
      buffer: Buffer;
    },
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<AttachmentMetadataDTO> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    await this.assertEntityInFund(
      access.organizationId,
      fundId,
      input.entityType,
      input.entityId
    );

    const validated = validateAttachmentBuffer(input.buffer, input.fileName);

    let storageProvider: "VERCEL_BLOB" | "POSTGRES_PRIVATE" = "POSTGRES_PRIVATE";
    let storageKey = `private/${access.organizationId}/${fundId}/${input.entityType.toLowerCase()}/${input.entityId}/${validated.fileName}`;
    let fileDataBase64: string | null = null;

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const blob = await putBlob(storageKey, input.buffer, {
        access: "private",
        contentType: validated.mimeType,
        addRandomSuffix: true,
      });
      storageProvider = "VERCEL_BLOB";
      storageKey = blob.pathname;
    } else {
      fileDataBase64 = input.buffer.toString("base64");
    }

    const inserted = await this.db
      .insert(attachments)
      .values({
        organizationId: access.organizationId,
        fundId,
        entityType: input.entityType,
        entityId: input.entityId,
        fileName: validated.fileName,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
        sha256: validated.sha256,
        storageProvider,
        storageKey,
        fileDataBase64,
        uploadedByUserId: actorUserId,
      })
      .returning();

    const row = inserted[0]!;

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "ATTACHMENT_UPLOADED",
      entityType: "attachment",
      entityId: row.id,
      newValues: {
        targetType: input.entityType,
        targetId: input.entityId,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
        storageProvider,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: row.id,
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      storageProvider: row.storageProvider,
      downloadUrl: `/api/v1/funds/${fundId}/attachments/${row.id}`,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async getPrivateAttachmentContent(
    actorUserId: string,
    fundId: string,
    attachmentId: string
  ): Promise<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    body: ReadableStream<Uint8Array> | Buffer;
  }> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const rows = await this.db
      .select()
      .from(attachments)
      .where(
        and(
          eq(attachments.id, attachmentId),
          eq(attachments.fundId, fundId),
          eq(attachments.organizationId, access.organizationId)
        )
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      throw new NotFoundError("ไม่พบไฟล์หลักฐานที่ต้องการ");
    }

    if (row.storageProvider === "VERCEL_BLOB") {
      const result = await getBlob(row.storageKey, {
        access: "private",
        useCache: false,
      });
      if (!result || result.statusCode !== 200 || !result.stream) {
        throw new NotFoundError("ไม่สามารถดึงไฟล์หลักฐานจากพื้นที่จัดเก็บได้");
      }
      return {
        fileName: row.fileName,
        mimeType: row.mimeType,
        sizeBytes: row.sizeBytes,
        body: result.stream,
      };
    }

    if (!row.fileDataBase64) {
      throw new ValidationError("ไม่พบข้อมูลไฟล์หลักฐาน");
    }

    return {
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      body: Buffer.from(row.fileDataBase64, "base64"),
    };
  }
}

export function createAttachmentsService(): AttachmentsService {
  return new AttachmentsService();
}

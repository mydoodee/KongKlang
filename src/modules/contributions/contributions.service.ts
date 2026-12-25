import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  attachments,
  contributions,
  funds,
  organizationMembers,
  userProfiles,
} from "@/db/schema";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import {
  createAuditService,
  type AuditService,
} from "@/modules/audit/audit.service";
import type { CreateContributionInput } from "@/modules/contributions/contributions.validation";
import { postTransactionWithJournalInTx } from "@/modules/ledger/ledger.service";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import {
  PERMISSIONS,
  ROLE_CODES,
  roleHasPermission,
} from "@/modules/memberships/rbac.constants";
import {
  createNotificationsService,
  type NotificationsService,
} from "@/modules/notifications/notifications.service";

export interface ContributionDTO {
  id: string;
  fundId: string;
  transactionId: string | null;
  contributorUserId: string;
  contributorName: string;
  recordedByUserId: string;
  type: "MEMBER_CONTRIBUTION" | "INITIAL_FUND" | "REFUND" | "OTHER";
  amount: string;
  currency: string;
  paymentMethod: "CASH" | "BANK_TRANSFER" | "CARD" | "OTHER";
  receivedAt: string;
  note: string | null;
  status:
    | "DRAFT"
    | "SUBMITTED"
    | "UNDER_REVIEW"
    | "CONFIRMED"
    | "REJECTED"
    | "CANCELLED";
  rejectionReason: string | null;
  confirmedAt: string | null;
  createdAt: string;
  attachments: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    downloadUrl: string;
  }>;
}

const CONTRIBUTION_TYPE_THAI: Record<string, string> = {
  MEMBER_CONTRIBUTION: "เงินสมทบกองกลาง",
  INITIAL_FUND: "เงินตั้งต้นกองทุน",
  REFUND: "เงินคืนเข้ากองกลาง",
  OTHER: "เงินเข้าอื่น ๆ",
};

export class ContributionsService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly audit: AuditService = createAuditService(),
    private readonly notifications: NotificationsService = createNotificationsService()
  ) {}

  async listContributions(
    actorUserId: string,
    fundId: string
  ): Promise<ContributionDTO[]> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const rows = await this.db
      .select({
        contribution: contributions,
        contributorName: userProfiles.displayName,
      })
      .from(contributions)
      .innerJoin(
        userProfiles,
        eq(userProfiles.userId, contributions.contributorUserId)
      )
      .where(
        and(
          eq(contributions.fundId, fundId),
          eq(contributions.organizationId, access.organizationId)
        )
      )
      .orderBy(desc(contributions.createdAt))
      .limit(50);

    const ids = rows.map((r) => r.contribution.id);
    const attachmentRows =
      ids.length > 0
        ? await this.db
            .select()
            .from(attachments)
            .where(
              and(
                eq(attachments.fundId, fundId),
                eq(attachments.entityType, "CONTRIBUTION"),
                inArray(attachments.entityId, ids)
              )
            )
        : [];

    const byEntity = new Map<
      string,
      Array<{ id: string; fileName: string; mimeType: string; downloadUrl: string }>
    >();
    for (const a of attachmentRows) {
      const list = byEntity.get(a.entityId) ?? [];
      list.push({
        id: a.id,
        fileName: a.fileName,
        mimeType: a.mimeType,
        downloadUrl: `/api/v1/funds/${fundId}/attachments/${a.id}`,
      });
      byEntity.set(a.entityId, list);
    }

    return rows.map((r) => ({
      id: r.contribution.id,
      fundId: r.contribution.fundId,
      transactionId: r.contribution.transactionId,
      contributorUserId: r.contribution.contributorUserId,
      contributorName: r.contributorName,
      recordedByUserId: r.contribution.recordedByUserId,
      type: r.contribution.type,
      amount: r.contribution.amount,
      currency: r.contribution.currency,
      paymentMethod: r.contribution.paymentMethod,
      receivedAt: r.contribution.receivedAt.toISOString(),
      note: r.contribution.note,
      status: r.contribution.status,
      rejectionReason: r.contribution.rejectionReason,
      confirmedAt: r.contribution.confirmedAt
        ? r.contribution.confirmedAt.toISOString()
        : null,
      createdAt: r.contribution.createdAt.toISOString(),
      attachments: byEntity.get(r.contribution.id) ?? [],
    }));
  }

  async createContribution(
    actorUserId: string,
    fundId: string,
    input: CreateContributionInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<{
    id: string;
    status: string;
    transactionId: string | null;
    referenceNumber: string | null;
  }> {
    const access =
      input.mode === "DIRECT_CONFIRM"
        ? await this.permissions.assertFundPermission(
            actorUserId,
            fundId,
            PERMISSIONS.CONTRIBUTION_RECORD
          )
        : await this.permissions.assertFundPermission(
            actorUserId,
            fundId,
            PERMISSIONS.FUND_VIEW
          );

    const fundRows = await this.db
      .select({ id: funds.id, status: funds.status, currency: funds.currency })
      .from(funds)
      .where(
        and(
          eq(funds.id, fundId),
          eq(funds.organizationId, access.organizationId)
        )
      )
      .limit(1);
    const fund = fundRows[0];
    if (!fund) {
      throw new NotFoundError("ไม่พบกองทุนที่ต้องการ");
    }
    if (fund.status !== "ACTIVE") {
      throw new ValidationError(
        "ไม่สามารถบันทึกเงินเข้าได้ เนื่องจากกองทุนไม่ได้อยู่ในสถานะเปิดใช้งาน"
      );
    }

    const contributorUserId = input.contributorUserId ?? actorUserId;
    if (contributorUserId !== actorUserId) {
      const memberCheck = await this.db
        .select({ id: organizationMembers.id })
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, access.organizationId),
            eq(organizationMembers.userId, contributorUserId),
            eq(organizationMembers.status, "ACTIVE")
          )
        )
        .limit(1);
      if (!memberCheck[0]) {
        throw new ForbiddenError("ผู้สมทบต้องเป็นสมาชิกในกลุ่มหรือองค์กรเดียวกัน");
      }
    }

    const receivedAt = input.receivedAt
      ? new Date(input.receivedAt)
      : new Date();
    const label = CONTRIBUTION_TYPE_THAI[input.type] ?? "เงินเข้า";
    const description = input.note ? `${label}: ${input.note}` : label;

    if (input.mode === "DIRECT_CONFIRM") {
      const created = await this.db.transaction(async (tx) => {
        const posted = await postTransactionWithJournalInTx(tx, {
          organizationId: access.organizationId,
          fundId,
          type: "CONTRIBUTION",
          amount: input.amount,
          currency: fund.currency,
          description,
          occurredAt: receivedAt,
          actorUserId,
          lines: [
            {
              accountCode: "1000",
              debit: input.amount,
              credit: "0.00",
              currency: fund.currency,
              memo: description,
            },
            {
              accountCode: "3000",
              debit: "0.00",
              credit: input.amount,
              currency: fund.currency,
              memo: description,
            },
          ],
        });

        const now = new Date();
        const inserted = await tx
          .insert(contributions)
          .values({
            organizationId: access.organizationId,
            fundId,
            transactionId: posted.transactionId,
            contributorUserId,
            recordedByUserId: actorUserId,
            reviewedByUserId: actorUserId,
            type: input.type,
            amount: input.amount,
            currency: fund.currency,
            paymentMethod: input.paymentMethod,
            receivedAt,
            note: input.note ?? null,
            status: "CONFIRMED",
            confirmedAt: now,
          })
          .returning({ id: contributions.id });

        return {
          id: inserted[0]!.id,
          status: "CONFIRMED",
          transactionId: posted.transactionId,
          referenceNumber: posted.referenceNumber,
        };
      });

      await this.audit.record({
        actorUserId,
        organizationId: access.organizationId,
        fundId,
        action: "CONTRIBUTION_CONFIRMED",
        entityType: "contribution",
        entityId: created.id,
        newValues: {
          amount: input.amount,
          type: input.type,
          referenceNumber: created.referenceNumber,
        },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });

      return created;
    }

    // SUBMIT_REQUEST: NOT posted to Ledger yet (never counted in confirmed balance!)
    const inserted = await this.db
      .insert(contributions)
      .values({
        organizationId: access.organizationId,
        fundId,
        transactionId: null,
        contributorUserId,
        recordedByUserId: actorUserId,
        type: input.type,
        amount: input.amount,
        currency: fund.currency,
        paymentMethod: input.paymentMethod,
        receivedAt,
        note: input.note ?? null,
        status: "SUBMITTED",
      })
      .returning({ id: contributions.id });

    const contributionId = inserted[0]!.id;

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "CONTRIBUTION_SUBMITTED",
      entityType: "contribution",
      entityId: contributionId,
      newValues: { amount: input.amount, type: input.type, status: "SUBMITTED" },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.notifications.notifyFundRoles({
      organizationId: access.organizationId,
      fundId,
      roleCodes: [ROLE_CODES.FUND_OWNER, ROLE_CODES.FUND_MANAGER],
      excludeUserId: actorUserId,
      type: "CONTRIBUTION_SUBMITTED",
      title: "มีรายการแจ้งโอนเงินรอตรวจสอบ",
      body: `สมาชิกส่งคำขอแจ้งโอนจำนวน ${input.amount} ${fund.currency}`,
      linkUrl: `/funds/${fundId}/transactions`,
    });

    return {
      id: contributionId,
      status: "SUBMITTED",
      transactionId: null,
      referenceNumber: null,
    };
  }

  async confirmContribution(
    actorUserId: string,
    fundId: string,
    contributionId: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<{
    id: string;
    status: "CONFIRMED";
    transactionId: string;
    referenceNumber: string;
  }> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.CONTRIBUTION_RECORD
    );

    const result = await this.db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(contributions)
        .where(
          and(
            eq(contributions.id, contributionId),
            eq(contributions.fundId, fundId),
            eq(contributions.organizationId, access.organizationId)
          )
        )
        .limit(1);

      const item = rows[0];
      if (!item) {
        throw new NotFoundError("ไม่พบรายการแจ้งโอนเงินที่ต้องการยืนยัน");
      }
      if (item.status === "CONFIRMED") {
        throw new ConflictError("รายการเงินเข้านี้ได้รับการยืนยันไปแล้ว");
      }
      if (item.status !== "SUBMITTED" && item.status !== "UNDER_REVIEW") {
        throw new ValidationError(
          `ไม่สามารถยืนยันรายการที่มีสถานะ ${item.status} ได้`
        );
      }

      const label = CONTRIBUTION_TYPE_THAI[item.type] ?? "เงินเข้า";
      const description = item.note ? `${label}: ${item.note}` : label;

      const posted = await postTransactionWithJournalInTx(tx, {
        organizationId: access.organizationId,
        fundId,
        type: "CONTRIBUTION",
        amount: item.amount,
        currency: item.currency,
        description,
        occurredAt: item.receivedAt,
        actorUserId,
        lines: [
          {
            accountCode: "1000",
            debit: item.amount,
            credit: "0.00",
            currency: item.currency,
            memo: description,
          },
          {
            accountCode: "3000",
            debit: "0.00",
            credit: item.amount,
            currency: item.currency,
            memo: description,
          },
        ],
      });

      const now = new Date();
      const updated = await tx
        .update(contributions)
        .set({
          status: "CONFIRMED",
          transactionId: posted.transactionId,
          reviewedByUserId: actorUserId,
          confirmedAt: now,
          updatedAt: now,
        })
        .where(
          and(
            eq(contributions.id, contributionId),
            inArray(contributions.status, ["SUBMITTED", "UNDER_REVIEW"])
          )
        )
        .returning({ id: contributions.id });

      if (!updated[0]) {
        throw new ConflictError("รายการนี้ถูกดำเนินการไปแล้ว");
      }

      return {
        id: item.id,
        status: "CONFIRMED" as const,
        transactionId: posted.transactionId,
        referenceNumber: posted.referenceNumber,
        amount: item.amount,
      };
    });

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "CONTRIBUTION_CONFIRMED",
      entityType: "contribution",
      entityId: contributionId,
      newValues: {
        amount: result.amount,
        referenceNumber: result.referenceNumber,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: result.id,
      status: result.status,
      transactionId: result.transactionId,
      referenceNumber: result.referenceNumber,
    };
  }

  async rejectContribution(
    actorUserId: string,
    fundId: string,
    contributionId: string,
    reason: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<void> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.CONTRIBUTION_RECORD
    );

    const updated = await this.db
      .update(contributions)
      .set({
        status: "REJECTED",
        reviewedByUserId: actorUserId,
        rejectionReason: reason,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(contributions.id, contributionId),
          eq(contributions.fundId, fundId),
          eq(contributions.organizationId, access.organizationId),
          inArray(contributions.status, ["SUBMITTED", "UNDER_REVIEW"])
        )
      )
      .returning({ id: contributions.id });

    if (!updated[0]) {
      throw new NotFoundError("ไม่พบรายการแจ้งโอนที่รอตรวจสอบ");
    }

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "CONTRIBUTION_REJECTED",
      entityType: "contribution",
      entityId: contributionId,
      reason,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async cancelContribution(
    actorUserId: string,
    fundId: string,
    contributionId: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<void> {
    const access = await this.permissions.assertFundPermission(
      actorUserId,
      fundId,
      PERMISSIONS.FUND_VIEW
    );

    const rows = await this.db
      .select()
      .from(contributions)
      .where(
        and(
          eq(contributions.id, contributionId),
          eq(contributions.fundId, fundId),
          eq(contributions.organizationId, access.organizationId)
        )
      )
      .limit(1);

    const item = rows[0];
    if (!item) {
      throw new NotFoundError("ไม่พบรายการแจ้งโอน");
    }
    if (item.status === "CONFIRMED") {
      throw new ValidationError(
        "ไม่สามารถยกเลิกรายการที่ยืนยันแล้วได้ กรุณาใช้การกลับรายการ (Reversal)"
      );
    }

    const canManage =
      roleHasPermission(access.orgRoleCode, PERMISSIONS.CONTRIBUTION_RECORD) ||
      (access.fundRoleCode !== null &&
        roleHasPermission(access.fundRoleCode, PERMISSIONS.CONTRIBUTION_RECORD));
    if (item.recordedByUserId !== actorUserId && !canManage) {
      throw new ForbiddenError("คุณไม่มีสิทธิ์ยกเลิกรายการนี้");
    }

    await this.db
      .update(contributions)
      .set({ status: "CANCELLED", updatedAt: new Date() })
      .where(eq(contributions.id, contributionId));

    await this.audit.record({
      actorUserId,
      organizationId: access.organizationId,
      fundId,
      action: "CONTRIBUTION_CANCELLED",
      entityType: "contribution",
      entityId: contributionId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}

export function createContributionsService(): ContributionsService {
  return new ContributionsService();
}

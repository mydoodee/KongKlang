import crypto from "node:crypto";
import { and, desc, eq, ne } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  departments,
  fundMembers,
  funds,
  invitations,
  organizationMembers,
  organizations,
  roles,
  userProfiles,
  users,
} from "@/db/schema";
import { ensureSystemRbacSeeded } from "@/db/seed-rbac";
import { buildInvitationEmailMessage, getEmailProvider } from "@/lib/email";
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
import { generateOpaqueToken, hashToken } from "@/modules/auth/session";
import {
  createPermissionService,
  type PermissionService,
} from "@/modules/memberships/permission.service";
import {
  getRoleThaiLabel,
  PERMISSIONS,
  ROLE_CODES,
  type RoleCode,
} from "@/modules/memberships/rbac.constants";
import type {
  CreateInvitationInput,
  UpdateOrgMemberInput,
} from "@/modules/memberships/membership.validation";

export interface OrgMemberDTO {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  roleCode: RoleCode;
  roleLabel: string;
  departmentId: string | null;
  departmentName: string | null;
  joinedAt: string;
}

export interface InvitationDTO {
  id: string;
  organizationId: string;
  fundId: string | null;
  email: string | null;
  inviteCode: string;
  roleCode: RoleCode;
  roleLabel: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  createdAt: string;
}

export interface InvitationPreviewDTO {
  organizationId: string;
  organizationName: string;
  organizationType: string;
  roleCode: RoleCode;
  roleLabel: string;
  emailRestricted: boolean;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
}

function generateInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(6);
  let code = "KK-";
  for (let i = 0; i < 6; i++) {
    code += alphabet[(bytes[i] ?? 0) % alphabet.length];
  }
  return code;
}

export class MembershipService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly permissions: PermissionService = createPermissionService(),
    private readonly audit: AuditService = createAuditService()
  ) {}

  async listOrgMembers(
    actorUserId: string,
    organizationId: string
  ): Promise<OrgMemberDTO[]> {
    await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.MEMBER_VIEW
    );

    const rows = await this.db
      .select({
        id: organizationMembers.id,
        userId: organizationMembers.userId,
        displayName: userProfiles.displayName,
        email: users.email,
        roleCode: roles.code,
        departmentId: organizationMembers.departmentId,
        departmentName: departments.name,
        joinedAt: organizationMembers.joinedAt,
      })
      .from(organizationMembers)
      .innerJoin(users, eq(users.id, organizationMembers.userId))
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .innerJoin(roles, eq(roles.id, organizationMembers.roleId))
      .leftJoin(
        departments,
        eq(departments.id, organizationMembers.departmentId)
      )
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.status, "ACTIVE")
        )
      )
      .orderBy(organizationMembers.joinedAt);

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      displayName: row.displayName,
      email: row.email,
      roleCode: row.roleCode as RoleCode,
      roleLabel: getRoleThaiLabel(row.roleCode),
      departmentId: row.departmentId,
      departmentName: row.departmentName,
      joinedAt: row.joinedAt.toISOString(),
    }));
  }

  async updateOrgMember(
    actorUserId: string,
    organizationId: string,
    memberId: string,
    input: UpdateOrgMemberInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<void> {
    const actor = await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.MEMBER_MANAGE
    );

    if (
      input.roleCode === ROLE_CODES.ORG_OWNER &&
      actor.roleCode !== ROLE_CODES.ORG_OWNER
    ) {
      throw new ForbiddenError("เฉพาะเจ้าขององค์กรเท่านั้นที่มอบสิทธิ์เจ้าขององค์กรได้");
    }

    const existingRows = await this.db
      .select({
        id: organizationMembers.id,
        userId: organizationMembers.userId,
        roleCode: roles.code,
        departmentId: organizationMembers.departmentId,
      })
      .from(organizationMembers)
      .innerJoin(roles, eq(roles.id, organizationMembers.roleId))
      .where(
        and(
          eq(organizationMembers.id, memberId),
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.status, "ACTIVE")
        )
      )
      .limit(1);

    const target = existingRows[0];
    if (!target) {
      throw new NotFoundError("ไม่พบสมาชิกที่ต้องการแก้ไข");
    }

    if (
      target.roleCode === ROLE_CODES.ORG_OWNER &&
      input.roleCode !== ROLE_CODES.ORG_OWNER
    ) {
      const otherOwners = await this.db
        .select({ id: organizationMembers.id })
        .from(organizationMembers)
        .innerJoin(roles, eq(roles.id, organizationMembers.roleId))
        .where(
          and(
            eq(organizationMembers.organizationId, organizationId),
            eq(organizationMembers.status, "ACTIVE"),
            eq(roles.code, ROLE_CODES.ORG_OWNER),
            ne(organizationMembers.id, memberId)
          )
        );
      if (otherOwners.length === 0) {
        throw new ValidationError("ต้องมีเจ้าของกลุ่มหรือองค์กรอย่างน้อย 1 คนเสมอ");
      }
    }

    if (input.departmentId) {
      const dept = await this.db
        .select({ id: departments.id })
        .from(departments)
        .where(
          and(
            eq(departments.id, input.departmentId),
            eq(departments.organizationId, organizationId)
          )
        )
        .limit(1);
      if (!dept[0]) {
        throw new ValidationError("ไม่พบแผนกที่ระบุในองค์กรนี้");
      }
    }

    const roleRows = await this.db
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.code, input.roleCode))
      .limit(1);
    const nextRole = roleRows[0];
    if (!nextRole) {
      throw new ValidationError("ไม่พบบทบาทที่เลือก");
    }

    await this.db
      .update(organizationMembers)
      .set({
        roleId: nextRole.id,
        departmentId: input.departmentId ?? null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(organizationMembers.id, memberId),
          eq(organizationMembers.organizationId, organizationId)
        )
      );

    await this.audit.record({
      actorUserId,
      organizationId,
      action: "ORG_MEMBER_UPDATED",
      entityType: "organization_member",
      entityId: memberId,
      oldValues: {
        roleCode: target.roleCode,
        departmentId: target.departmentId,
      },
      newValues: {
        roleCode: input.roleCode,
        departmentId: input.departmentId ?? null,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async removeOrgMember(
    actorUserId: string,
    organizationId: string,
    memberId: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<void> {
    await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.MEMBER_MANAGE
    );

    const existingRows = await this.db
      .select({
        id: organizationMembers.id,
        userId: organizationMembers.userId,
        roleCode: roles.code,
      })
      .from(organizationMembers)
      .innerJoin(roles, eq(roles.id, organizationMembers.roleId))
      .where(
        and(
          eq(organizationMembers.id, memberId),
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.status, "ACTIVE")
        )
      )
      .limit(1);

    const target = existingRows[0];
    if (!target) {
      throw new NotFoundError("ไม่พบสมาชิกที่ต้องการนำออก");
    }

    if (target.roleCode === ROLE_CODES.ORG_OWNER) {
      const otherOwners = await this.db
        .select({ id: organizationMembers.id })
        .from(organizationMembers)
        .innerJoin(roles, eq(roles.id, organizationMembers.roleId))
        .where(
          and(
            eq(organizationMembers.organizationId, organizationId),
            eq(organizationMembers.status, "ACTIVE"),
            eq(roles.code, ROLE_CODES.ORG_OWNER),
            ne(organizationMembers.id, memberId)
          )
        );
      if (otherOwners.length === 0) {
        throw new ValidationError("ไม่สามารถนำเจ้าของกลุ่มหรือองค์กรคนสุดท้ายออกได้");
      }
    }

    const now = new Date();
    await this.db.transaction(async (tx) => {
      await tx
        .update(organizationMembers)
        .set({ status: "REMOVED", updatedAt: now })
        .where(eq(organizationMembers.id, memberId));

      await tx
        .update(fundMembers)
        .set({ status: "REMOVED", updatedAt: now })
        .where(
          and(
            eq(fundMembers.organizationId, organizationId),
            eq(fundMembers.userId, target.userId)
          )
        );
    });

    await this.audit.record({
      actorUserId,
      organizationId,
      action: "ORG_MEMBER_REMOVED",
      entityType: "organization_member",
      entityId: memberId,
      oldValues: { userId: target.userId, roleCode: target.roleCode },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async createInvitation(
    actorUserId: string,
    organizationId: string,
    input: CreateInvitationInput,
    meta: { ipAddress?: string; userAgent?: string; appBaseUrl?: string } = {}
  ): Promise<{
    invitation: InvitationDTO;
    inviteUrl: string;
    emailSent: boolean;
  }> {
    await ensureSystemRbacSeeded(this.db);
    const actor = await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.MEMBER_INVITE
    );

    if (
      input.roleCode === ROLE_CODES.ORG_OWNER &&
      actor.roleCode !== ROLE_CODES.ORG_OWNER
    ) {
      throw new ForbiddenError("เฉพาะเจ้าขององค์กรเท่านั้นที่เชิญในบทบาทเจ้าขององค์กรได้");
    }

    const orgRows = await this.db
      .select({ id: organizations.id, name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    const org = orgRows[0];
    if (!org) {
      throw new NotFoundError("ไม่พบกลุ่มหรือองค์กร");
    }

    if (input.fundId) {
      const fundRows = await this.db
        .select({ id: funds.id })
        .from(funds)
        .where(
          and(
            eq(funds.id, input.fundId),
            eq(funds.organizationId, organizationId)
          )
        )
        .limit(1);
      if (!fundRows[0]) {
        throw new ValidationError("ไม่พบกองทุนที่ระบุในองค์กรนี้");
      }
    }

    const roleRows = await this.db
      .select({ id: roles.id, code: roles.code })
      .from(roles)
      .where(eq(roles.code, input.roleCode))
      .limit(1);
    const role = roleRows[0];
    if (!role) {
      throw new ValidationError("ไม่พบบทบาทที่ระบุ");
    }

    const rawToken = generateOpaqueToken();
    const inviteCode = generateInviteCode();
    const expiresAt = new Date(
      Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000
    );

    const inserted = await this.db
      .insert(invitations)
      .values({
        organizationId,
        fundId: input.fundId ?? null,
        email: input.email ?? null,
        inviteCode,
        tokenHash: hashToken(rawToken),
        roleId: role.id,
        invitedByUserId: actorUserId,
        status: "PENDING",
        expiresAt,
      })
      .returning();

    const row = inserted[0];
    if (!row) {
      throw new Error("Failed to create invitation");
    }

    const baseUrl = (
      meta.appBaseUrl ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000"
    ).replace(/\/$/, "");
    const inviteUrl = `${baseUrl}/invite/${encodeURIComponent(rawToken)}`;

    let emailSent = false;
    if (input.email) {
      const inviterRows = await this.db
        .select({ displayName: userProfiles.displayName })
        .from(userProfiles)
        .where(eq(userProfiles.userId, actorUserId))
        .limit(1);
      const inviterName = inviterRows[0]?.displayName ?? "สมาชิก KongKlang";

      const delivery = await getEmailProvider().send(
        buildInvitationEmailMessage({
          to: input.email,
          inviterName,
          organizationName: org.name,
          roleLabel: getRoleThaiLabel(role.code),
          inviteCode,
          inviteUrl,
        }),
        inviteUrl
      );
      emailSent = delivery.delivered;
    }

    await this.audit.record({
      actorUserId,
      organizationId,
      fundId: input.fundId ?? null,
      action: "INVITATION_CREATED",
      entityType: "invitation",
      entityId: row.id,
      newValues: {
        email: row.email,
        inviteCode: row.inviteCode,
        roleCode: role.code,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      invitation: {
        id: row.id,
        organizationId: row.organizationId,
        fundId: row.fundId,
        email: row.email,
        inviteCode: row.inviteCode,
        roleCode: role.code as RoleCode,
        roleLabel: getRoleThaiLabel(role.code),
        status: row.status,
        expiresAt: row.expiresAt.toISOString(),
        createdAt: row.createdAt.toISOString(),
      },
      inviteUrl,
      emailSent,
    };
  }

  async listInvitations(
    actorUserId: string,
    organizationId: string
  ): Promise<InvitationDTO[]> {
    await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.MEMBER_VIEW
    );

    const rows = await this.db
      .select({
        id: invitations.id,
        organizationId: invitations.organizationId,
        fundId: invitations.fundId,
        email: invitations.email,
        inviteCode: invitations.inviteCode,
        roleCode: roles.code,
        status: invitations.status,
        expiresAt: invitations.expiresAt,
        createdAt: invitations.createdAt,
      })
      .from(invitations)
      .innerJoin(roles, eq(roles.id, invitations.roleId))
      .where(eq(invitations.organizationId, organizationId))
      .orderBy(desc(invitations.createdAt));

    const now = new Date();
    return rows.map((row) => ({
      id: row.id,
      organizationId: row.organizationId,
      fundId: row.fundId,
      email: row.email,
      inviteCode: row.inviteCode,
      roleCode: row.roleCode as RoleCode,
      roleLabel: getRoleThaiLabel(row.roleCode),
      status:
        row.status === "PENDING" && row.expiresAt <= now
          ? "EXPIRED"
          : row.status,
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async revokeInvitation(
    actorUserId: string,
    organizationId: string,
    invitationId: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<void> {
    await this.permissions.assertOrgPermission(
      actorUserId,
      organizationId,
      PERMISSIONS.MEMBER_INVITE
    );

    const updated = await this.db
      .update(invitations)
      .set({ status: "REVOKED" })
      .where(
        and(
          eq(invitations.id, invitationId),
          eq(invitations.organizationId, organizationId),
          eq(invitations.status, "PENDING")
        )
      )
      .returning({ id: invitations.id });

    if (!updated[0]) {
      throw new NotFoundError("ไม่พบคำเชิญที่สามารถยกเลิกได้");
    }

    await this.audit.record({
      actorUserId,
      organizationId,
      action: "INVITATION_REVOKED",
      entityType: "invitation",
      entityId: invitationId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  private async findInvitationByCodeOrToken(codeOrToken: string) {
    const trimmed = codeOrToken.trim();
    const upperCode = trimmed.toUpperCase();
    const hashed = hashToken(trimmed);

    const byCode = await this.db
      .select({
        invitation: invitations,
        organizationName: organizations.name,
        organizationType: organizations.type,
        roleCode: roles.code,
      })
      .from(invitations)
      .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
      .innerJoin(roles, eq(roles.id, invitations.roleId))
      .where(eq(invitations.inviteCode, upperCode))
      .limit(1);

    if (byCode[0]) return byCode[0];

    const byToken = await this.db
      .select({
        invitation: invitations,
        organizationName: organizations.name,
        organizationType: organizations.type,
        roleCode: roles.code,
      })
      .from(invitations)
      .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
      .innerJoin(roles, eq(roles.id, invitations.roleId))
      .where(eq(invitations.tokenHash, hashed))
      .limit(1);

    return byToken[0] ?? null;
  }

  async previewInvitation(codeOrToken: string): Promise<InvitationPreviewDTO> {
    const found = await this.findInvitationByCodeOrToken(codeOrToken);
    if (!found) {
      throw new NotFoundError("ไม่พบคำเชิญหรือรหัสเชิญไม่ถูกต้อง");
    }

    const now = new Date();
    const effectiveStatus =
      found.invitation.status === "PENDING" && found.invitation.expiresAt <= now
        ? "EXPIRED"
        : found.invitation.status;

    return {
      organizationId: found.invitation.organizationId,
      organizationName: found.organizationName,
      organizationType: found.organizationType,
      roleCode: found.roleCode as RoleCode,
      roleLabel: getRoleThaiLabel(found.roleCode),
      emailRestricted: found.invitation.email !== null,
      status: effectiveStatus,
      expiresAt: found.invitation.expiresAt.toISOString(),
    };
  }

  async acceptInvitation(
    actorUserId: string,
    actorEmail: string,
    codeOrToken: string,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<{
    organizationId: string;
    organizationType: string;
    fundId: string | null;
  }> {
    const found = await this.findInvitationByCodeOrToken(codeOrToken);
    if (!found) {
      throw new NotFoundError("ไม่พบคำเชิญหรือรหัสเชิญไม่ถูกต้อง");
    }

    const inv = found.invitation;
    if (inv.status !== "PENDING") {
      throw new ConflictError("คำเชิญนี้ถูกใช้งานหรือยกเลิกไปแล้ว");
    }
    if (inv.expiresAt <= new Date()) {
      throw new ValidationError("คำเชิญนี้หมดอายุแล้ว");
    }
    if (inv.email && inv.email.toLowerCase() !== actorEmail.toLowerCase()) {
      throw new ForbiddenError("คำเชิญนี้ถูกส่งให้เฉพาะอีเมลอื่นเท่านั้น");
    }

    const now = new Date();
    await this.db.transaction(async (tx) => {
      // Mark invitation accepted atomically (prevents double-accept race)
      const claimed = await tx
        .update(invitations)
        .set({
          status: "ACCEPTED",
          acceptedByUserId: actorUserId,
          acceptedAt: now,
        })
        .where(and(eq(invitations.id, inv.id), eq(invitations.status, "PENDING")))
        .returning({ id: invitations.id });

      if (!claimed[0]) {
        throw new ConflictError("คำเชิญนี้ถูกใช้งานไปแล้ว");
      }

      const existingMember = await tx
        .select({ id: organizationMembers.id })
        .from(organizationMembers)
        .where(
          and(
            eq(organizationMembers.organizationId, inv.organizationId),
            eq(organizationMembers.userId, actorUserId)
          )
        )
        .limit(1);

      if (existingMember[0]) {
        await tx
          .update(organizationMembers)
          .set({
            status: "ACTIVE",
            roleId: inv.roleId,
            updatedAt: now,
          })
          .where(eq(organizationMembers.id, existingMember[0].id));
      } else {
        await tx.insert(organizationMembers).values({
          organizationId: inv.organizationId,
          userId: actorUserId,
          roleId: inv.roleId,
          status: "ACTIVE",
          joinedAt: now,
        });
      }

      if (inv.fundId) {
        const memberRoleRows = await tx
          .select({ id: roles.id })
          .from(roles)
          .where(eq(roles.code, ROLE_CODES.MEMBER))
          .limit(1);
        const fundRoleId = memberRoleRows[0]?.id ?? inv.roleId;

        const existingFundMember = await tx
          .select({ id: fundMembers.id })
          .from(fundMembers)
          .where(
            and(
              eq(fundMembers.fundId, inv.fundId),
              eq(fundMembers.userId, actorUserId)
            )
          )
          .limit(1);

        if (existingFundMember[0]) {
          await tx
            .update(fundMembers)
            .set({ status: "ACTIVE", roleId: fundRoleId, updatedAt: now })
            .where(eq(fundMembers.id, existingFundMember[0].id));
        } else {
          await tx.insert(fundMembers).values({
            organizationId: inv.organizationId,
            fundId: inv.fundId,
            userId: actorUserId,
            roleId: fundRoleId,
            status: "ACTIVE",
            joinedAt: now,
          });
        }
      }
    });

    await this.audit.record({
      actorUserId,
      organizationId: inv.organizationId,
      fundId: inv.fundId,
      action: "INVITATION_ACCEPTED",
      entityType: "invitation",
      entityId: inv.id,
      newValues: { inviteCode: inv.inviteCode },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      organizationId: inv.organizationId,
      organizationType: found.organizationType,
      fundId: inv.fundId,
    };
  }
}

export function createMembershipService(): MembershipService {
  return new MembershipService();
}

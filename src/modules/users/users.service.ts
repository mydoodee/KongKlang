import { eq } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { authTokens, userProfiles, users } from "@/db/schema";
import { buildVerifyEmailMessage, getEmailProvider } from "@/lib/email";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { createAuditService, type AuditService } from "@/modules/audit/audit.service";
import type { PublicUser } from "@/modules/auth/auth.service";
import { generateOpaqueToken, hashToken } from "@/modules/auth/session";
import type { UpdateProfileInput } from "@/modules/users/users.validation";

export class UsersService {
  constructor(
    private readonly db: Database = getDb(),
    private readonly auditService: AuditService = createAuditService()
  ) {}

  async getProfile(userId: string): Promise<PublicUser> {
    const rows = await this.db
      .select({
        id: users.id,
        email: users.email,
        emailVerifiedAt: users.emailVerifiedAt,
        createdAt: users.createdAt,
        displayName: userProfiles.displayName,
        avatarUrl: userProfiles.avatarUrl,
        phone: userProfiles.phone,
        locale: userProfiles.locale,
        timezone: userProfiles.timezone,
      })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(eq(users.id, userId))
      .limit(1);

    const row = rows[0];
    if (!row) {
      throw new NotFoundError("ไม่พบข้อมูลผู้ใช้");
    }

    return {
      id: row.id,
      email: row.email,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      phone: row.phone,
      locale: row.locale,
      timezone: row.timezone,
      emailVerified: row.emailVerifiedAt !== null,
      emailVerifiedAt: row.emailVerifiedAt
        ? row.emailVerifiedAt.toISOString()
        : null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async updateProfile(
    userId: string,
    input: UpdateProfileInput,
    meta: { ipAddress?: string; userAgent?: string } = {}
  ): Promise<PublicUser> {
    const before = await this.getProfile(userId);
    const now = new Date();

    await this.db
      .update(userProfiles)
      .set({
        displayName: input.displayName,
        phone: input.phone ?? null,
        avatarUrl: input.avatarUrl ?? null,
        locale: input.locale,
        timezone: input.timezone,
        updatedAt: now,
      })
      .where(eq(userProfiles.userId, userId));

    await this.auditService.record({
      actorUserId: userId,
      action: "USER_PROFILE_UPDATED",
      entityType: "user_profile",
      entityId: userId,
      oldValues: {
        displayName: before.displayName,
        phone: before.phone,
        locale: before.locale,
        timezone: before.timezone,
      },
      newValues: {
        displayName: input.displayName,
        phone: input.phone ?? null,
        locale: input.locale,
        timezone: input.timezone,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return this.getProfile(userId);
  }

  async resendVerificationEmail(
    userId: string,
    meta: { ipAddress?: string; userAgent?: string; appBaseUrl?: string } = {}
  ): Promise<{ sent: boolean; previewUrl?: string }> {
    const profile = await this.getProfile(userId);
    if (profile.emailVerified) {
      throw new ValidationError("อีเมลของคุณได้รับการยืนยันเรียบร้อยแล้ว");
    }

    const rawToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await this.db.insert(authTokens).values({
      userId,
      type: "EMAIL_VERIFY",
      tokenHash: hashToken(rawToken),
      expiresAt,
    });

    const baseUrl = (
      meta.appBaseUrl ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000"
    ).replace(/\/$/, "");
    const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;

    const emailProvider = getEmailProvider();
    const delivery = await emailProvider.send(
      buildVerifyEmailMessage({
        to: profile.email,
        displayName: profile.displayName,
        verifyUrl,
      }),
      verifyUrl
    );

    await this.auditService.record({
      actorUserId: userId,
      action: "AUTH_EMAIL_VERIFICATION_RESENT",
      entityType: "user",
      entityId: userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      sent: delivery.delivered,
      previewUrl: delivery.previewUrl,
    };
  }
}

export function createUsersService(): UsersService {
  return new UsersService();
}

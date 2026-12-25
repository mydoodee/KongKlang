import {
  buildPasswordResetMessage,
  buildVerifyEmailMessage,
  getEmailProvider,
  type EmailProvider,
} from "@/lib/email";
import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/errors";
import {
  createAuditService,
  type AuditService,
} from "@/modules/audit/audit.service";
import {
  DrizzleAuthRepository,
  type AuthRepository,
  type AuthUserRecord,
} from "@/modules/auth/auth.repository";
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from "@/modules/auth/auth.validation";
import { hashPassword, verifyPassword } from "@/modules/auth/password";
import {
  computeSessionExpiry,
  generateOpaqueToken,
  hashToken,
} from "@/modules/auth/session";

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  phone: string | null;
  locale: string;
  timezone: string;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  createdAt: string;
}

export interface AuthActionMeta {
  ipAddress?: string;
  userAgent?: string;
  appBaseUrl?: string;
}

export interface AuthSessionResult {
  user: PublicUser;
  sessionToken: string;
  expiresAt: Date;
  verificationPreviewUrl?: string;
}

function toPublicUser(record: AuthUserRecord): PublicUser {
  return {
    id: record.id,
    email: record.email,
    displayName: record.displayName,
    avatarUrl: record.avatarUrl,
    phone: record.phone,
    locale: record.locale,
    timezone: record.timezone,
    emailVerified: record.emailVerifiedAt !== null,
    emailVerifiedAt: record.emailVerifiedAt
      ? record.emailVerifiedAt.toISOString()
      : null,
    createdAt: record.createdAt.toISOString(),
  };
}

function resolveAppBaseUrl(override?: string): string {
  if (override) {
    return override.replace(/\/$/, "");
  }
  const configured =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");
  return configured.replace(/\/$/, "");
}

export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly auditService: AuditService,
    private readonly emailProvider: EmailProvider
  ) {}

  async register(
    input: RegisterInput,
    meta: AuthActionMeta = {}
  ): Promise<AuthSessionResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.repository.findUserByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError("อีเมลนี้ถูกใช้งานในระบบแล้ว");
    }

    const passwordHash = await hashPassword(input.password);
    const createdUser = await this.repository.createUserWithProfile({
      email: normalizedEmail,
      passwordHash,
      displayName: input.displayName.trim(),
    });

    const rawVerifyToken = generateOpaqueToken();
    const verifyExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await this.repository.createAuthToken({
      userId: createdUser.id,
      type: "EMAIL_VERIFY",
      tokenHash: hashToken(rawVerifyToken),
      expiresAt: verifyExpiresAt,
    });

    const verifyUrl = `${resolveAppBaseUrl(meta.appBaseUrl)}/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;
    const delivery = await this.emailProvider.send(
      buildVerifyEmailMessage({
        to: createdUser.email,
        displayName: createdUser.displayName,
        verifyUrl,
      }),
      verifyUrl
    );

    const sessionToken = generateOpaqueToken();
    const expiresAt = computeSessionExpiry();
    await this.repository.createSession({
      userId: createdUser.id,
      tokenHash: hashToken(sessionToken),
      expiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.auditService.record({
      actorUserId: createdUser.id,
      action: "AUTH_REGISTER",
      entityType: "user",
      entityId: createdUser.id,
      newValues: {
        email: createdUser.email,
        displayName: createdUser.displayName,
      },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: toPublicUser(createdUser),
      sessionToken,
      expiresAt,
      verificationPreviewUrl: delivery.previewUrl,
    };
  }

  async login(
    input: LoginInput,
    meta: AuthActionMeta = {}
  ): Promise<AuthSessionResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.repository.findUserByEmail(normalizedEmail);

    if (!user) {
      throw new UnauthorizedError("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    }

    if (user.status !== "ACTIVE") {
      throw new ForbiddenError("บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ");
    }

    const validPassword = await verifyPassword(input.password, user.passwordHash);
    if (!validPassword) {
      await this.auditService.record({
        actorUserId: user.id,
        action: "AUTH_LOGIN_FAILED",
        entityType: "user",
        entityId: user.id,
        reason: "Invalid credentials",
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedError("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    }

    const sessionToken = generateOpaqueToken();
    const expiresAt = computeSessionExpiry();
    await this.repository.createSession({
      userId: user.id,
      tokenHash: hashToken(sessionToken),
      expiresAt,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    await this.auditService.record({
      actorUserId: user.id,
      action: "AUTH_LOGIN",
      entityType: "user",
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: toPublicUser(user),
      sessionToken,
      expiresAt,
    };
  }

  async logout(rawToken: string | null, meta: AuthActionMeta = {}): Promise<void> {
    if (!rawToken) {
      return;
    }
    const userId = await this.repository.revokeSessionByTokenHash(
      hashToken(rawToken)
    );
    if (userId) {
      await this.auditService.record({
        actorUserId: userId,
        action: "AUTH_LOGOUT",
        entityType: "user",
        entityId: userId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }
  }

  async getSessionUser(rawToken: string | null): Promise<PublicUser | null> {
    if (!rawToken) {
      return null;
    }
    const session = await this.repository.findActiveSessionByTokenHash(
      hashToken(rawToken)
    );
    if (!session) {
      return null;
    }
    return toPublicUser(session.user);
  }

  async verifyEmail(
    input: VerifyEmailInput,
    meta: AuthActionMeta = {}
  ): Promise<{ verified: true }> {
    const tokenRecord = await this.repository.findValidAuthToken(
      hashToken(input.token),
      "EMAIL_VERIFY"
    );

    if (!tokenRecord) {
      throw new ValidationError("ลิงก์ยืนยันอีเมลไม่ถูกต้องหรือหมดอายุแล้ว");
    }

    await this.repository.markEmailVerifiedAndUseToken(
      tokenRecord.userId,
      tokenRecord.id
    );

    await this.auditService.record({
      actorUserId: tokenRecord.userId,
      action: "AUTH_EMAIL_VERIFIED",
      entityType: "user",
      entityId: tokenRecord.userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { verified: true };
  }

  async requestPasswordReset(
    input: ForgotPasswordInput,
    meta: AuthActionMeta = {}
  ): Promise<{ accepted: true; resetPreviewUrl?: string }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.repository.findUserByEmail(normalizedEmail);

    if (!user || user.status !== "ACTIVE") {
      // Never disclose whether an account exists for the given email.
      return { accepted: true };
    }

    const rawResetToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await this.repository.createAuthToken({
      userId: user.id,
      type: "PASSWORD_RESET",
      tokenHash: hashToken(rawResetToken),
      expiresAt,
    });

    const resetUrl = `${resolveAppBaseUrl(meta.appBaseUrl)}/reset-password?token=${encodeURIComponent(rawResetToken)}`;
    const delivery = await this.emailProvider.send(
      buildPasswordResetMessage({
        to: user.email,
        displayName: user.displayName,
        resetUrl,
      }),
      resetUrl
    );

    await this.auditService.record({
      actorUserId: user.id,
      action: "AUTH_PASSWORD_RESET_REQUESTED",
      entityType: "user",
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      accepted: true,
      resetPreviewUrl: delivery.previewUrl,
    };
  }

  async resetPassword(
    input: ResetPasswordInput,
    meta: AuthActionMeta = {}
  ): Promise<{ reset: true }> {
    const tokenRecord = await this.repository.findValidAuthToken(
      hashToken(input.token),
      "PASSWORD_RESET"
    );

    if (!tokenRecord) {
      throw new ValidationError("ลิงก์ตั้งรหัสผ่านใหม่ไม่ถูกต้องหรือหมดอายุแล้ว");
    }

    const newPasswordHash = await hashPassword(input.newPassword);
    await this.repository.updatePasswordAndUseToken(
      tokenRecord.userId,
      tokenRecord.id,
      newPasswordHash
    );

    await this.auditService.record({
      actorUserId: tokenRecord.userId,
      action: "AUTH_PASSWORD_RESET_COMPLETED",
      entityType: "user",
      entityId: tokenRecord.userId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { reset: true };
  }
}

export function createAuthService(): AuthService {
  return new AuthService(
    new DrizzleAuthRepository(),
    createAuditService(),
    getEmailProvider()
  );
}

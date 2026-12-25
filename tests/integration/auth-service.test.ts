import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import type { AuthTokenRow } from "@/db/schema";
import type { EmailDeliveryResult, EmailMessage, EmailProvider } from "@/lib/email";
import { ConflictError, UnauthorizedError, ValidationError } from "@/lib/errors";
import type {
  AuditRepository,
  CreateAuditLogInput,
} from "@/modules/audit/audit.repository";
import { AuditService } from "@/modules/audit/audit.service";
import type {
  AuthRepository,
  AuthSessionWithUser,
  AuthUserRecord,
} from "@/modules/auth/auth.repository";
import { AuthService } from "@/modules/auth/auth.service";

class InMemoryAuthRepository implements AuthRepository {
  users = new Map<string, AuthUserRecord>();
  sessions = new Map<
    string,
    { id: string; userId: string; tokenHash: string; expiresAt: Date; revokedAt: Date | null }
  >();
  tokens = new Map<string, AuthTokenRow>();

  async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    for (const user of this.users.values()) {
      if (user.email === email) return user;
    }
    return null;
  }

  async findUserById(userId: string): Promise<AuthUserRecord | null> {
    return this.users.get(userId) ?? null;
  }

  async createUserWithProfile(input: {
    email: string;
    passwordHash: string;
    displayName: string;
  }): Promise<AuthUserRecord> {
    const id = crypto.randomUUID();
    const record: AuthUserRecord = {
      id,
      email: input.email,
      passwordHash: input.passwordHash,
      emailVerifiedAt: null,
      status: "ACTIVE",
      displayName: input.displayName,
      avatarUrl: null,
      phone: null,
      locale: "th",
      timezone: "Asia/Bangkok",
      createdAt: new Date(),
    };
    this.users.set(id, record);
    return record;
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<{ id: string }> {
    const id = crypto.randomUUID();
    this.sessions.set(input.tokenHash, {
      id,
      userId: input.userId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
    });
    return { id };
  }

  async findActiveSessionByTokenHash(
    tokenHash: string
  ): Promise<AuthSessionWithUser | null> {
    const session = this.sessions.get(tokenHash);
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      return null;
    }
    const user = this.users.get(session.userId);
    if (!user || user.status !== "ACTIVE") {
      return null;
    }
    return { sessionId: session.id, expiresAt: session.expiresAt, user };
  }

  async revokeSessionByTokenHash(tokenHash: string): Promise<string | null> {
    const session = this.sessions.get(tokenHash);
    if (!session || session.revokedAt) return null;
    session.revokedAt = new Date();
    return session.userId;
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.userId === userId && !session.revokedAt) {
        session.revokedAt = new Date();
      }
    }
  }

  async createAuthToken(input: {
    userId: string;
    type: "EMAIL_VERIFY" | "PASSWORD_RESET";
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    const id = crypto.randomUUID();
    this.tokens.set(input.tokenHash, {
      id,
      userId: input.userId,
      type: input.type,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      usedAt: null,
      createdAt: new Date(),
    });
  }

  async findValidAuthToken(
    tokenHash: string,
    type: "EMAIL_VERIFY" | "PASSWORD_RESET"
  ): Promise<AuthTokenRow | null> {
    const token = this.tokens.get(tokenHash);
    if (!token || token.type !== type || token.usedAt || token.expiresAt <= new Date()) {
      return null;
    }
    return token;
  }

  async markEmailVerifiedAndUseToken(userId: string, tokenId: string): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      user.emailVerifiedAt = new Date();
    }
    for (const token of this.tokens.values()) {
      if (token.id === tokenId) {
        token.usedAt = new Date();
      }
    }
  }

  async updatePasswordAndUseToken(
    userId: string,
    tokenId: string,
    newPasswordHash: string
  ): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      user.passwordHash = newPasswordHash;
    }
    for (const token of this.tokens.values()) {
      if (token.id === tokenId) {
        token.usedAt = new Date();
      }
    }
    await this.revokeAllUserSessions(userId);
  }
}

class MemoryAuditRepository implements AuditRepository {
  logs: CreateAuditLogInput[] = [];
  async insert(entry: CreateAuditLogInput): Promise<void> {
    this.logs.push(entry);
  }
}

class MemoryEmailProvider implements EmailProvider {
  sent: Array<{ message: EmailMessage; previewUrl?: string }> = [];
  async send(
    message: EmailMessage,
    previewUrl?: string
  ): Promise<EmailDeliveryResult> {
    this.sent.push({ message, previewUrl });
    return { delivered: true, provider: "dev-console", previewUrl };
  }
}

describe("AuthService end-to-end flows", () => {
  it("handles register, duplicate conflict, email verification, login, password reset, and session revocation", async () => {
    const authRepo = new InMemoryAuthRepository();
    const auditRepo = new MemoryAuditRepository();
    const emailProvider = new MemoryEmailProvider();
    const service = new AuthService(
      authRepo,
      new AuditService(auditRepo),
      emailProvider
    );

    // 1. Register
    const registered = await service.register({
      email: "Mintra@KongKlang.app",
      password: "Password123",
      displayName: "มินตรา",
    });

    expect(registered.user.email).toBe("mintra@kongklang.app");
    expect(registered.user.emailVerified).toBe(false);
    expect(registered.sessionToken.length).toBeGreaterThan(20);
    expect(emailProvider.sent).toHaveLength(1);

    // 2. Duplicate registration rejected
    await expect(
      service.register({
        email: "mintra@kongklang.app",
        password: "Password123",
        displayName: "Duplicate",
      })
    ).rejects.toBeInstanceOf(ConflictError);

    // 3. Session resolves user
    const sessionUser = await service.getSessionUser(registered.sessionToken);
    expect(sessionUser?.id).toBe(registered.user.id);

    // 4. Verify email using emitted preview URL token
    const verifyUrl = new URL(emailProvider.sent[0]!.previewUrl!);
    const verifyToken = verifyUrl.searchParams.get("token")!;
    await service.verifyEmail({ token: verifyToken });

    const verifiedUser = await service.getSessionUser(registered.sessionToken);
    expect(verifiedUser?.emailVerified).toBe(true);

    // Token cannot be reused
    await expect(service.verifyEmail({ token: verifyToken })).rejects.toBeInstanceOf(
      ValidationError
    );

    // 5. Wrong password fails and is audited
    await expect(
      service.login({
        email: "mintra@kongklang.app",
        password: "WrongPassword9",
      })
    ).rejects.toBeInstanceOf(UnauthorizedError);

    // 6. Password reset revokes all existing sessions
    const resetReq = await service.requestPasswordReset({
      email: "mintra@kongklang.app",
    });
    expect(resetReq.accepted).toBe(true);
    expect(emailProvider.sent).toHaveLength(2);

    const resetUrl = new URL(emailProvider.sent[1]!.previewUrl!);
    const resetToken = resetUrl.searchParams.get("token")!;
    await service.resetPassword({
      token: resetToken,
      newPassword: "NewStrongPass99",
    });

    // Previous session must now be invalid
    expect(await service.getSessionUser(registered.sessionToken)).toBeNull();

    // Old password no longer works; new password works
    await expect(
      service.login({
        email: "mintra@kongklang.app",
        password: "Password123",
      })
    ).rejects.toBeInstanceOf(UnauthorizedError);

    const loggedIn = await service.login({
      email: "mintra@kongklang.app",
      password: "NewStrongPass99",
    });
    expect(loggedIn.user.id).toBe(registered.user.id);

    // 7. Logout revokes session
    await service.logout(loggedIn.sessionToken);
    expect(await service.getSessionUser(loggedIn.sessionToken)).toBeNull();

    // 8. Verify audit trail recorded all key actions
    const actions = auditRepo.logs.map((log) => log.action);
    expect(actions).toEqual([
      "AUTH_REGISTER",
      "AUTH_EMAIL_VERIFIED",
      "AUTH_LOGIN_FAILED",
      "AUTH_PASSWORD_RESET_REQUESTED",
      "AUTH_PASSWORD_RESET_COMPLETED",
      "AUTH_LOGIN_FAILED",
      "AUTH_LOGIN",
      "AUTH_LOGOUT",
    ]);
  });

  it("does not leak account existence on forgot-password for unknown email", async () => {
    const authRepo = new InMemoryAuthRepository();
    const auditRepo = new MemoryAuditRepository();
    const emailProvider = new MemoryEmailProvider();
    const service = new AuthService(
      authRepo,
      new AuditService(auditRepo),
      emailProvider
    );

    const result = await service.requestPasswordReset({
      email: "nobody@kongklang.app",
    });

    expect(result).toEqual({ accepted: true });
    expect(emailProvider.sent).toHaveLength(0);
  });
});

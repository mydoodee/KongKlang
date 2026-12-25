import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import {
  authSessions,
  authTokens,
  userProfiles,
  users,
  type AuthTokenRow,
} from "@/db/schema";

export interface AuthUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
  displayName: string;
  avatarUrl: string | null;
  phone: string | null;
  locale: string;
  timezone: string;
  createdAt: Date;
}

export interface AuthSessionWithUser {
  sessionId: string;
  expiresAt: Date;
  user: AuthUserRecord;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<AuthUserRecord | null>;
  findUserById(userId: string): Promise<AuthUserRecord | null>;
  createUserWithProfile(input: {
    email: string;
    passwordHash: string;
    displayName: string;
  }): Promise<AuthUserRecord>;
  createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<{ id: string }>;
  findActiveSessionByTokenHash(
    tokenHash: string
  ): Promise<AuthSessionWithUser | null>;
  revokeSessionByTokenHash(tokenHash: string): Promise<string | null>;
  revokeAllUserSessions(userId: string): Promise<void>;
  createAuthToken(input: {
    userId: string;
    type: "EMAIL_VERIFY" | "PASSWORD_RESET";
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  findValidAuthToken(
    tokenHash: string,
    type: "EMAIL_VERIFY" | "PASSWORD_RESET"
  ): Promise<AuthTokenRow | null>;
  markEmailVerifiedAndUseToken(userId: string, tokenId: string): Promise<void>;
  updatePasswordAndUseToken(
    userId: string,
    tokenId: string,
    newPasswordHash: string
  ): Promise<void>;
}

export class DrizzleAuthRepository implements AuthRepository {
  constructor(private readonly db: Database = getDb()) {}

  async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    const rows = await this.db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        emailVerifiedAt: users.emailVerifiedAt,
        status: users.status,
        displayName: userProfiles.displayName,
        avatarUrl: userProfiles.avatarUrl,
        phone: userProfiles.phone,
        locale: userProfiles.locale,
        timezone: userProfiles.timezone,
        createdAt: users.createdAt,
      })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);

    return rows[0] ?? null;
  }

  async findUserById(userId: string): Promise<AuthUserRecord | null> {
    const rows = await this.db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        emailVerifiedAt: users.emailVerifiedAt,
        status: users.status,
        displayName: userProfiles.displayName,
        avatarUrl: userProfiles.avatarUrl,
        phone: userProfiles.phone,
        locale: userProfiles.locale,
        timezone: userProfiles.timezone,
        createdAt: users.createdAt,
      })
      .from(users)
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .limit(1);

    return rows[0] ?? null;
  }

  async createUserWithProfile(input: {
    email: string;
    passwordHash: string;
    displayName: string;
  }): Promise<AuthUserRecord> {
    return this.db.transaction(async (tx) => {
      const insertedUsers = await tx
        .insert(users)
        .values({
          email: input.email,
          passwordHash: input.passwordHash,
          status: "ACTIVE",
        })
        .returning();

      const user = insertedUsers[0];
      if (!user) {
        throw new Error("Failed to insert user record");
      }

      const insertedProfiles = await tx
        .insert(userProfiles)
        .values({
          userId: user.id,
          displayName: input.displayName,
          locale: "th",
          timezone: "Asia/Bangkok",
        })
        .returning();

      const profile = insertedProfiles[0];
      if (!profile) {
        throw new Error("Failed to insert user profile record");
      }

      return {
        id: user.id,
        email: user.email,
        passwordHash: user.passwordHash,
        emailVerifiedAt: user.emailVerifiedAt,
        status: user.status,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
        phone: profile.phone,
        locale: profile.locale,
        timezone: profile.timezone,
        createdAt: user.createdAt,
      };
    });
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<{ id: string }> {
    const inserted = await this.db
      .insert(authSessions)
      .values({
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      })
      .returning({ id: authSessions.id });

    const session = inserted[0];
    if (!session) {
      throw new Error("Failed to create auth session");
    }
    return session;
  }

  async findActiveSessionByTokenHash(
    tokenHash: string
  ): Promise<AuthSessionWithUser | null> {
    const now = new Date();
    const rows = await this.db
      .select({
        sessionId: authSessions.id,
        expiresAt: authSessions.expiresAt,
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        emailVerifiedAt: users.emailVerifiedAt,
        status: users.status,
        displayName: userProfiles.displayName,
        avatarUrl: userProfiles.avatarUrl,
        phone: userProfiles.phone,
        locale: userProfiles.locale,
        timezone: userProfiles.timezone,
        createdAt: users.createdAt,
      })
      .from(authSessions)
      .innerJoin(users, eq(users.id, authSessions.userId))
      .innerJoin(userProfiles, eq(userProfiles.userId, users.id))
      .where(
        and(
          eq(authSessions.tokenHash, tokenHash),
          isNull(authSessions.revokedAt),
          gt(authSessions.expiresAt, now),
          eq(users.status, "ACTIVE"),
          isNull(users.deletedAt)
        )
      )
      .limit(1);

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      sessionId: row.sessionId,
      expiresAt: row.expiresAt,
      user: {
        id: row.id,
        email: row.email,
        passwordHash: row.passwordHash,
        emailVerifiedAt: row.emailVerifiedAt,
        status: row.status,
        displayName: row.displayName,
        avatarUrl: row.avatarUrl,
        phone: row.phone,
        locale: row.locale,
        timezone: row.timezone,
        createdAt: row.createdAt,
      },
    };
  }

  async revokeSessionByTokenHash(tokenHash: string): Promise<string | null> {
    const updated = await this.db
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(authSessions.tokenHash, tokenHash),
          isNull(authSessions.revokedAt)
        )
      )
      .returning({ userId: authSessions.userId });

    return updated[0]?.userId ?? null;
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.db
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(
        and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt))
      );
  }

  async createAuthToken(input: {
    userId: string;
    type: "EMAIL_VERIFY" | "PASSWORD_RESET";
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.db.insert(authTokens).values({
      userId: input.userId,
      type: input.type,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
    });
  }

  async findValidAuthToken(
    tokenHash: string,
    type: "EMAIL_VERIFY" | "PASSWORD_RESET"
  ): Promise<AuthTokenRow | null> {
    const now = new Date();
    const rows = await this.db
      .select()
      .from(authTokens)
      .where(
        and(
          eq(authTokens.tokenHash, tokenHash),
          eq(authTokens.type, type),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, now)
        )
      )
      .limit(1);

    return rows[0] ?? null;
  }

  async markEmailVerifiedAndUseToken(
    userId: string,
    tokenId: string
  ): Promise<void> {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ emailVerifiedAt: now, updatedAt: now })
        .where(eq(users.id, userId));

      await tx
        .update(authTokens)
        .set({ usedAt: now })
        .where(eq(authTokens.id, tokenId));
    });
  }

  async updatePasswordAndUseToken(
    userId: string,
    tokenId: string,
    newPasswordHash: string
  ): Promise<void> {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: newPasswordHash, updatedAt: now })
        .where(eq(users.id, userId));

      await tx
        .update(authTokens)
        .set({ usedAt: now })
        .where(eq(authTokens.id, tokenId));

      await tx
        .update(authSessions)
        .set({ revokedAt: now })
        .where(
          and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt))
        );
    });
  }
}

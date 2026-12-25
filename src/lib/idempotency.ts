import crypto from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { idempotencyKeys } from "@/db/schema";
import { ConflictError } from "@/lib/errors";

export function hashRequestPayload(payload: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(payload ?? null))
    .digest("hex");
}

export function extractIdempotencyKey(request: Request): string | null {
  const raw = request.headers.get("idempotency-key")?.trim();
  if (!raw) return null;
  return raw.slice(0, 128);
}

export interface IdempotentExecutionResult<T> {
  replayed: boolean;
  status: number;
  body: T;
}

export async function runWithIdempotency<T extends Record<string, unknown>>(
  params: {
    key: string | null;
    actorUserId: string;
    method: string;
    path: string;
    payload: unknown;
    ttlHours?: number;
    db?: Database;
  },
  execute: () => Promise<{ status: number; body: T }>
): Promise<IdempotentExecutionResult<T>> {
  if (!params.key) {
    const fresh = await execute();
    return { replayed: false, status: fresh.status, body: fresh.body };
  }

  const db = params.db ?? getDb();
  const scopedKey = `${params.actorUserId}:${params.method}:${params.path}:${params.key}`;
  const keyHash = crypto.createHash("sha256").update(scopedKey).digest("hex");
  const requestHash = hashRequestPayload(params.payload);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + (params.ttlHours ?? 24) * 60 * 60 * 1000
  );

  // Try reserving the idempotency key atomically
  const inserted = await db
    .insert(idempotencyKeys)
    .values({
      key: keyHash,
      actorUserId: params.actorUserId,
      requestMethod: params.method,
      requestPath: params.path,
      requestHash,
      expiresAt,
    })
    .onConflictDoNothing({ target: idempotencyKeys.key })
    .returning({ id: idempotencyKeys.id });

  if (!inserted[0]) {
    const existingRows = await db
      .select()
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.key, keyHash),
          gt(idempotencyKeys.expiresAt, now)
        )
      )
      .limit(1);

    const existing = existingRows[0];
    if (existing) {
      if (existing.requestHash !== requestHash) {
        throw new ConflictError(
          "Idempotency-Key นี้ถูกใช้งานกับข้อมูลคำขอที่ต่างกันแล้ว"
        );
      }
      if (existing.responseStatus !== null && existing.responseBody !== null) {
        return {
          replayed: true,
          status: existing.responseStatus,
          body: existing.responseBody as T,
        };
      }
      throw new ConflictError("คำขอเดิมกำลังประมวลผลอยู่ กรุณารอสักครู่");
    }
  }

  try {
    const result = await execute();
    await db
      .update(idempotencyKeys)
      .set({
        responseStatus: result.status,
        responseBody: result.body,
      })
      .where(eq(idempotencyKeys.key, keyHash));

    return { replayed: false, status: result.status, body: result.body };
  } catch (error) {
    // Clean up reservation if execution failed before completion so caller can retry cleanly
    await db
      .delete(idempotencyKeys)
      .where(eq(idempotencyKeys.key, keyHash))
      .catch(() => undefined);
    throw error;
  }
}

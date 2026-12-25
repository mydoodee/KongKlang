import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ForbiddenError } from "@/lib/errors";

export interface RequestMeta {
  requestId: string;
  ipAddress: string;
  userAgent: string;
}

export function getRequestMeta(request: Request): RequestMeta {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ipAddress =
    forwardedFor?.split(",")[0]?.trim() || realIp?.trim() || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";
  const requestId =
    request.headers.get("x-request-id") || crypto.randomUUID();

  return { requestId, ipAddress, userAgent };
}

export function assertSameOrigin(request: Request): void {
  // Bearer-authenticated API clients (future native app) are exempt from browser CSRF origin checks.
  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) {
    return;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    return;
  }

  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) {
    return;
  }

  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      throw new ForbiddenError("คำขอไม่ผ่านการตรวจสอบแหล่งที่มา (CSRF)");
    }
  } catch (err) {
    if (err instanceof ForbiddenError) {
      throw err;
    }
    throw new ForbiddenError("แหล่งที่มาของคำขอไม่ถูกต้อง");
  }
}

export function jsonOk<T>(
  data: T,
  status = 200,
  headers?: Record<string, string>
): NextResponse<{ data: T }> {
  return NextResponse.json({ data }, { status, headers });
}

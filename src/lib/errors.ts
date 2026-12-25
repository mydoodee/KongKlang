import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logger } from "@/lib/logger";

export type AppErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export interface ErrorFieldDetail {
  field: string;
  message: string;
}

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly statusCode: number;
  public readonly details?: ErrorFieldDetail[];

  constructor(
    code: AppErrorCode,
    message: string,
    statusCode: number,
    details?: ErrorFieldDetail[]
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message = "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง", details?: ErrorFieldDetail[]) {
    super("VALIDATION_ERROR", message, 400, details);
    this.name = "ValidationError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "กรุณาเข้าสู่ระบบก่อนดำเนินการ") {
    super("UNAUTHORIZED", message, 401);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "คุณไม่มีสิทธิ์ดำเนินการนี้") {
    super("FORBIDDEN", message, 403);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "ไม่พบข้อมูลที่ต้องการ") {
    super("NOT_FOUND", message, 404);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends AppError {
  constructor(message = "ข้อมูลซ้ำกับที่มีอยู่ในระบบ") {
    super("CONFLICT", message, 409);
    this.name = "ConflictError";
  }
}

export class RateLimitError extends AppError {
  public readonly retryAfterSeconds: number;

  constructor(
    message = "ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
    retryAfterSeconds = 60
  ) {
    super("RATE_LIMITED", message, 429);
    this.name = "RateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "ระบบไม่สามารถให้บริการได้ชั่วคราว") {
    super("SERVICE_UNAVAILABLE", message, 503);
    this.name = "ServiceUnavailableError";
  }
}

export interface ApiErrorPayload {
  error: {
    code: AppErrorCode;
    message: string;
    details?: ErrorFieldDetail[];
    requestId?: string;
  };
}

export function mapErrorToPayload(
  error: unknown,
  requestId?: string
): { status: number; payload: ApiErrorPayload; headers?: Record<string, string> } {
  if (error instanceof ZodError) {
    const details: ErrorFieldDetail[] = error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      message: issue.message,
    }));
    return {
      status: 400,
      payload: {
        error: {
          code: "VALIDATION_ERROR",
          message: "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
          details,
          requestId,
        },
      },
    };
  }

  if (error instanceof RateLimitError) {
    return {
      status: error.statusCode,
      headers: { "Retry-After": String(error.retryAfterSeconds) },
      payload: {
        error: {
          code: error.code,
          message: error.message,
          requestId,
        },
      },
    };
  }

  if (error instanceof AppError) {
    return {
      status: error.statusCode,
      payload: {
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
          requestId,
        },
      },
    };
  }

  logger.error("Unhandled application error", {
    requestId,
    error,
  });

  return {
    status: 500,
    payload: {
      error: {
        code: "INTERNAL_ERROR",
        message: "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง",
        requestId,
      },
    },
  };
}

export function toErrorResponse(
  error: unknown,
  requestId?: string
): NextResponse<ApiErrorPayload> {
  const mapped = mapErrorToPayload(error, requestId);
  return NextResponse.json(mapped.payload, {
    status: mapped.status,
    headers: mapped.headers,
  });
}

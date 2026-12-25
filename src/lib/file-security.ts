import crypto from "node:crypto";
import { ValidationError } from "@/lib/errors";

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedAttachmentMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

export function detectMimeFromMagicBytes(
  buffer: Uint8Array
): AllowedAttachmentMime | null {
  if (buffer.length < 4) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return "application/pdf";
  }

  return null;
}

export function sanitizeFileName(rawName: string): string {
  const base = rawName
    .replace(/[/\\?%*:|"<>]/g, "_")
    .replace(/\s+/g, "_")
    .trim();
  if (!base) {
    return "receipt";
  }
  return base.slice(0, 120);
}

export function validateAttachmentBuffer(
  buffer: Buffer,
  originalFileName: string
): {
  mimeType: AllowedAttachmentMime;
  fileName: string;
  sizeBytes: number;
  sha256: string;
} {
  if (buffer.length === 0) {
    throw new ValidationError("ไฟล์ที่อัปโหลดว่างเปล่า");
  }
  if (buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new ValidationError("ขนาดไฟล์หลักฐานต้องไม่เกิน 5 MB");
  }

  const detected = detectMimeFromMagicBytes(buffer);
  if (!detected) {
    throw new ValidationError(
      "ชนิดไฟล์ไม่รองรับ อนุญาตเฉพาะไฟล์ภาพ JPEG, PNG, WebP หรือ PDF ที่ถูกต้องเท่านั้น"
    );
  }

  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  return {
    mimeType: detected,
    fileName: sanitizeFileName(originalFileName),
    sizeBytes: buffer.length,
    sha256,
  };
}

import { describe, expect, it } from "vitest";
import { ValidationError } from "@/lib/errors";
import {
  MAX_ATTACHMENT_BYTES,
  detectMimeFromMagicBytes,
  sanitizeFileName,
  validateAttachmentBuffer,
} from "@/lib/file-security";

describe("Attachment magic-bytes MIME security", () => {
  it("detects valid JPEG, PNG, WebP, and PDF magic headers", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const webp = Buffer.from("RIFF0000WEBPdata");
    const pdf = Buffer.from("%PDF-1.7\n...");

    expect(detectMimeFromMagicBytes(png)).toBe("image/png");
    expect(detectMimeFromMagicBytes(jpg)).toBe("image/jpeg");
    expect(detectMimeFromMagicBytes(webp)).toBe("image/webp");
    expect(detectMimeFromMagicBytes(pdf)).toBe("application/pdf");

    const validated = validateAttachmentBuffer(png, "../slip image.png");
    expect(validated.mimeType).toBe("image/png");
    expect(validated.fileName).not.toContain("/");
    expect(validated.sha256).toHaveLength(64);
  });

  it("rejects spoofed extensions, HTML/scripts, empty files, and oversized buffers", () => {
    const spoofedHtml = Buffer.from("<html><script>alert(1)</script></html>");
    expect(() => validateAttachmentBuffer(spoofedHtml, "slip.jpg")).toThrow(
      ValidationError
    );

    expect(() => validateAttachmentBuffer(Buffer.alloc(0), "empty.png")).toThrow(
      ValidationError
    );

    const oversized = Buffer.alloc(MAX_ATTACHMENT_BYTES + 1);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;
    expect(() => validateAttachmentBuffer(oversized, "huge.jpg")).toThrow(
      ValidationError
    );

    expect(sanitizeFileName("../../etc/passwd")).not.toContain("/");
  });
});

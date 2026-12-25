"use client";

import * as React from "react";
import jsQR from "jsqr";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ScanLine,
  Sparkles,
  X,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import type { ParsedSlipResultDTO } from "@/modules/slips/slip-parser.service";

interface SlipScannerDropzoneProps {
  fundId: string;
  mode: "INCOME" | "EXPENSE";
  file: File | null;
  onFileSelected: (file: File | null) => void;
  onParsed: (result: ParsedSlipResultDTO) => void;
}

/**
 * Decodes Thai Bank Slip Mini-QR directly on the client canvas.
 * Scans full image first, then bottom-right & bottom-half crops where Thai banks place slip QRs.
 */
async function decodeQrFromImageFile(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image load failed"));
      el.src = imageUrl;
    });

    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    // Try full image, then bottom-right crop (Thai bank mini-QR spot), then bottom half
    const regions: Array<[number, number, number, number]> = [
      [0, 0, width, height],
      [
        Math.floor(width * 0.45),
        Math.floor(height * 0.45),
        Math.ceil(width * 0.55),
        Math.ceil(height * 0.55),
      ],
      [0, Math.floor(height * 0.5), width, Math.ceil(height * 0.5)],
    ];

    for (const [rx, ry, rw, rh] of regions) {
      if (rw <= 10 || rh <= 10) continue;
      canvas.width = rw;
      canvas.height = rh;
      ctx.drawImage(
        img,
        rx / scale,
        ry / scale,
        rw / scale,
        rh / scale,
        0,
        0,
        rw,
        rh
      );
      const imageData = ctx.getImageData(0, 0, rw, rh);
      const decoded = jsQR(imageData.data, rw, rh, {
        inversionAttempts: "attemptBoth",
      });
      if (decoded?.data) {
        return decoded.data;
      }
    }

    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export function SlipScannerDropzone({
  fundId,
  mode,
  file,
  onFileSelected,
  onParsed,
}: SlipScannerDropzoneProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = React.useState(false);
  const [result, setResult] = React.useState<ParsedSlipResultDTO | null>(null);
  const [scanError, setScanError] = React.useState<string | null>(null);
  const previewUrl = React.useMemo(() => {
    if (!file || !file.type.startsWith("image/")) return null;
    return URL.createObjectURL(file);
  }, [file]);

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const activeResult = file ? result : null;
  const activeScanError = file ? scanError : null;

  async function handleFileChange(nextFile: File | null) {
    onFileSelected(nextFile);
    setResult(null);
    setScanError(null);

    if (!nextFile) return;

    setScanning(true);
    try {
      const qrPayload = await decodeQrFromImageFile(nextFile);

      const fd = new FormData();
      fd.append("file", nextFile);
      fd.append("mode", mode);
      if (qrPayload) {
        fd.append("qrPayload", qrPayload);
      }

      const res = await fetch(`/api/v1/funds/${fundId}/slips/parse`, {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as {
        data?: { parsed: ParsedSlipResultDTO };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setScanError(json.error?.message ?? "ไม่สามารถตรวจสอบไฟล์สลิปได้");
        return;
      }

      setResult(json.data.parsed);
      onParsed(json.data.parsed);
    } catch {
      setScanError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อตรวจสลิปได้ กรุณากรอกข้อมูลเอง");
    } finally {
      setScanning(false);
    }
  }

  function handleClear() {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    handleFileChange(null);
  }

  return (
    <div className="space-y-3 rounded-2xl border border-dashed border-[#D96C91]/50 bg-[#FFF9FA] p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-[#382D32]">
            <ScanLine className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            {mode === "INCOME"
              ? "อัปโหลดสลิปรายการรับ (ตรวจสอบสลิปอัตโนมัติ)"
              : "อัปโหลดสลิปจ่าย / ใบเสร็จ (ดึงยอดลงบันทึกจ่ายอัตโนมัติ)"}
          </p>
          <p className="text-xs text-[#82747A]">
            รองรับ JPEG, PNG, WebP, PDF สูงสุด 5 MB — ตรวจ QR สลิปธนาคารไทยและดึงยอดให้อัตโนมัติ
          </p>
        </div>
        {file ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="ลบไฟล์สลิปที่เลือก"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#82747A] hover:bg-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <input
        ref={inputRef}
        id={`slip-upload-${mode.toLowerCase()}`}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
        className="block w-full rounded-xl border border-[#F0E4E8] bg-white px-3 py-2.5 text-sm text-[#382D32] file:mr-3 file:rounded-lg file:border-0 file:bg-[#FBE8EF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#8E3556] cursor-pointer"
      />

      {scanning ? (
        <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs font-medium text-[#D96C91] border border-[#F0E4E8]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          กำลังตรวจสอบ QR สลิปและดึงจำนวนเงิน...
        </div>
      ) : null}

      {activeScanError ? <Alert variant="warning">{activeScanError}</Alert> : null}

      {activeResult ? (
        <div className="space-y-2.5 rounded-xl border border-[#F0E4E8] bg-white p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {activeResult.qrVerified ? (
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                QR สลิปธนาคารไทย ({activeResult.bankName})
              </Badge>
            ) : activeResult.bankName ? (
              <Badge variant="neutral">{activeResult.bankName}</Badge>
            ) : null}
            {activeResult.amount ? (
              <Badge variant="primary">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                ยอด {activeResult.amount} บาท
              </Badge>
            ) : null}
            {activeResult.referenceNo ? (
              <Badge variant="neutral">Ref: {activeResult.referenceNo}</Badge>
            ) : null}
            {activeResult.recipientMatched === true ? (
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                ผู้รับตรงบัญชีกลาง
              </Badge>
            ) : null}
          </div>

          <p className="text-xs font-medium text-[#382D32]">
            {activeResult.summaryText}
          </p>

          {activeResult.senderName ||
          activeResult.recipientName ||
          activeResult.occurredAtLocal ||
          activeResult.memo ? (
            <div className="grid gap-1.5 rounded-lg border border-[#F0E4E8] bg-[#FFF9FA] p-2.5 text-xs text-[#382D32] sm:grid-cols-2">
              {activeResult.senderName ? (
                <p>
                  <span className="text-[#82747A]">ผู้โอน:</span>{" "}
                  <strong>{activeResult.senderName}</strong>
                </p>
              ) : null}
              {activeResult.recipientName ? (
                <p>
                  <span className="text-[#82747A]">ผู้รับ / ร้านค้า:</span>{" "}
                  <strong>{activeResult.recipientName}</strong>
                </p>
              ) : null}
              {activeResult.occurredAtLocal ? (
                <p>
                  <span className="text-[#82747A]">วัน–เวลาตามสลิป:</span>{" "}
                  <strong className="tabular-nums">
                    {activeResult.occurredAtLocal.replace("T", " ")}
                  </strong>
                </p>
              ) : null}
              {activeResult.memo ? (
                <p>
                  <span className="text-[#82747A]">บันทึกช่วยจำ:</span>{" "}
                  <strong>{activeResult.memo}</strong>
                </p>
              ) : null}
            </div>
          ) : null}

          {activeResult.recipientWarning ? (
            <Alert variant="warning">{activeResult.recipientWarning}</Alert>
          ) : null}

          {activeResult.aiError ? (
            <Alert variant="warning">{activeResult.aiError}</Alert>
          ) : null}

          {activeResult.duplicateDetected && activeResult.duplicateWarning ? (
            <Alert variant="danger">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {activeResult.duplicateWarning}
              </span>
            </Alert>
          ) : null}
        </div>
      ) : null}

      {previewUrl ? (
        <div className="flex items-center gap-3 rounded-xl border border-[#F0E4E8] bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="ตัวอย่างสลิปที่อัปโหลด"
            className="h-16 w-16 rounded-lg object-cover border border-[#F0E4E8]"
          />
          <div className="min-w-0 flex-1 text-xs">
            <p className="truncate font-medium text-[#382D32]">{file?.name}</p>
            <p className="text-[#82747A]">
              ไฟล์นี้จะถูกแนบเป็นหลักฐานแบบ Private โดยอัตโนมัติเมื่อกดบันทึก
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

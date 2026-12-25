"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="th">
      <body className="flex min-h-dvh items-center justify-center bg-[#FFF9FA] px-4 text-[#382D32]">
        <div className="w-full max-w-md rounded-2xl border border-[#F0E4E8] bg-white p-8 text-center">
          <h1 className="text-lg font-semibold">เกิดข้อผิดพลาดในระบบ</h1>
          <p className="mt-2 text-sm text-[#82747A]">
            กรุณาลองโหลดหน้าใหม่อีกครั้ง
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 min-h-11 rounded-xl bg-[#D96C91] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#C85B80]"
          >
            ลองใหม่อีกครั้ง
          </button>
        </div>
      </body>
    </html>
  );
}

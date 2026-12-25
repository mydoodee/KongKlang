"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/ui/state-view";

export default function RootError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4 py-10">
      <StateView
        kind="error"
        title="เกิดข้อผิดพลาดบางอย่าง"
        description="ระบบไม่สามารถแสดงหน้านี้ได้ชั่วคราว กรุณาลองใหม่อีกครั้งหรือกลับไปหน้าหลัก"
        className="w-full"
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button onClick={reset}>ลองใหม่อีกครั้ง</Button>
            <Link href="/">
              <Button variant="secondary">กลับหน้าหลัก</Button>
            </Link>
          </div>
        }
      />
    </div>
  );
}

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/ui/state-view";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md items-center justify-center px-4 py-10">
      <StateView
        kind="empty"
        title="ไม่พบหน้าที่คุณต้องการ"
        description="ลิงก์นี้อาจถูกย้ายหรือยังไม่ได้เปิดใช้งานในระบบ"
        className="w-full"
        action={
          <Link href="/">
            <Button size="lg">กลับหน้าหลัก</Button>
          </Link>
        }
      />
    </div>
  );
}

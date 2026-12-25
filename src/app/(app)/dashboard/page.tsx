import type { Metadata } from "next";
import { CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StateView } from "@/components/ui/state-view";
import { formatDateTime } from "@/lib/utils";
import { requirePageUser } from "@/modules/auth/auth.guard";

export const metadata: Metadata = {
  title: "หน้าหลัก",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePageUser();

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#F0E4E8] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-[#82747A]">สวัสดี</p>
            <h1 className="mt-0.5 text-2xl font-bold text-[#382D32]">
              {user.displayName}
            </h1>
            <p className="mt-1 text-xs text-[#82747A]">{user.email}</p>
          </div>
          <Badge variant={user.emailVerified ? "success" : "warning"}>
            {user.emailVerified ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ยืนยันอีเมลแล้ว
              </>
            ) : (
              <>
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                รอยืนยันอีเมล
              </>
            )}
          </Badge>
        </div>

        {!user.emailVerified ? (
          <Alert variant="warning" className="mt-4">
            อีเมลของคุณยังไม่ได้รับการยืนยัน กรุณาตรวจสอบลิงก์ยืนยันอีเมลเพื่อความปลอดภัยของบัญชี
          </Alert>
        ) : null}
      </section>

      <StateView
        kind="empty"
        title="ยังไม่มีกองกลางในบัญชีของคุณ"
        description="ระบบพื้นฐาน (Phase 0) พร้อมใช้งานแล้ว ฟีเจอร์สร้างกลุ่ม องค์กร เชิญสมาชิก และกองทุนจะเปิดใช้งานใน Phase 1"
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck
              className="h-5 w-5 text-[#D96C91]"
              aria-hidden="true"
            />
            สถานะบัญชีและระบบพื้นฐาน
          </CardTitle>
          <CardDescription>
            ข้อมูลบัญชีจริงจาก Neon PostgreSQL (Phase 0 — Foundation)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-[#FFF9FA] p-3 border border-[#F0E4E8]">
              <dt className="text-xs text-[#82747A]">ภาษา / เขตเวลา</dt>
              <dd className="mt-1 font-medium text-[#382D32]">
                {user.locale.toUpperCase()} · {user.timezone}
              </dd>
            </div>
            <div className="rounded-xl bg-[#FFF9FA] p-3 border border-[#F0E4E8]">
              <dt className="text-xs text-[#82747A]">สร้างบัญชีเมื่อ</dt>
              <dd className="mt-1 font-medium text-[#382D32]">
                {formatDateTime(user.createdAt, "th", user.timezone)}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

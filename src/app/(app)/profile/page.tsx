import type { Metadata } from "next";
import Link from "next/link";
import { Building2, PiggyBank, Shield } from "lucide-react";
import { JoinByCodeCard } from "@/components/organizations/join-by-code-card";
import { ProfileForm } from "@/components/profile/profile-form";
import { PwaInstallCard } from "@/components/pwa/pwa-install-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "โปรไฟล์และการตั้งค่า",
};

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requirePageUser();
  const orgs = await createOrganizationsService().listUserOrganizations(user.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#382D32]">โปรไฟล์ของฉัน</h1>
        <p className="mt-1 text-sm text-[#82747A]">
          จัดการข้อมูลส่วนตัว ภาษา เขตเวลา และกลุ่มที่คุณเป็นสมาชิก
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">ข้อมูลบัญชี</CardTitle>
          <CardDescription>
            ปรับชื่อที่แสดง เบอร์โทร และเขตเวลาสำหรับแสดงวันที่ในแอป
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm user={user} />
        </CardContent>
      </Card>

      <JoinByCodeCard />

      <PwaInstallCard />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            ความเป็นส่วนตัวและความปลอดภัยของข้อมูล
          </CardTitle>
          <CardDescription>
            ข้อมูลของแต่ละกลุ่มและองค์กรแยกอิสระ (Multi-tenant Isolation)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1.5 text-xs text-[#82747A]">
          <p>
            • หลักฐานสลิปและใบเสร็จถูกจัดเก็บแบบส่วนตัว (Private Storage)
            เข้าถึงได้เฉพาะสมาชิกที่มีสิทธิ์ในกองทุนนั้นเท่านั้น
          </p>
          <p>
            • รายการทางการเงินที่ยืนยันแล้ว (POSTED Ledger) และ Audit Log
            ไม่สามารถแก้ไขหรือลบโดยไร้ร่องรอยได้
          </p>
          <p>
            • คุณสามารถส่งออกข้อมูลรายงานทางการเงินเป็น CSV / Excel / PDF
            ได้ตลอดเวลาจากหน้ารายงานของแต่ละกองทุน
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            ทางลัดจัดการกลุ่มและองค์กร ({orgs.length})
          </CardTitle>
          <CardDescription>
            คุณสามารถเป็นสมาชิกได้หลายกลุ่มและหลายองค์กรในบัญชีเดียว
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link href="/groups">
            <Button variant="secondary" size="md">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              กลุ่มและองค์กรของฉัน
            </Button>
          </Link>
          <Link href="/funds">
            <Button variant="outline" size="md">
              <PiggyBank className="h-4 w-4" aria-hidden="true" />
              รายการกองกลางทั้งหมด
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

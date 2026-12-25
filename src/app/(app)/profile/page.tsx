import type { Metadata } from "next";
import Link from "next/link";
import { Building2, PiggyBank } from "lucide-react";
import { JoinByCodeCard } from "@/components/organizations/join-by-code-card";
import { ProfileForm } from "@/components/profile/profile-form";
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

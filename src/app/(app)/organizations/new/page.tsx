import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { OrganizationForm } from "@/components/organizations/organization-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "สร้างองค์กรใหม่",
};

export default function NewOrganizationPage() {
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link
        href="/groups"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#82747A] hover:text-[#382D32]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปหน้ารายการกลุ่มและองค์กร
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>สร้างองค์กรหรือบริษัทใหม่</CardTitle>
          <CardDescription>
            รองรับการแบ่งแผนก หลายกองทุน บทบาทผู้อนุมัติ และผู้ตรวจสอบแยกตามสิทธิ์
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OrganizationForm mode="create" defaultType="ORGANIZATION" />
        </CardContent>
      </Card>
    </div>
  );
}

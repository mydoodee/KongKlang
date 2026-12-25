import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CreateGroupWizard } from "@/components/groups/create-group-wizard";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "สร้างกลุ่มใหม่",
};

export default function NewGroupPage() {
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Link
        href="/groups"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[#82747A] hover:text-[#382D32]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปหน้ารายการกลุ่ม
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>สร้างกลุ่มใหม่</CardTitle>
          <CardDescription>
            ตั้งชื่อกลุ่ม เงินกองกลางตั้งต้น งบประมาณ และวันที่เริ่ม–สิ้นสุดได้ในขั้นตอนเดียว
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateGroupWizard />
        </CardContent>
      </Card>
    </div>
  );
}

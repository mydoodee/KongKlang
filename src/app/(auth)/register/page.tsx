import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentUser } from "@/modules/auth/auth.guard";

export const metadata: Metadata = {
  title: "สมัครสมาชิก",
};

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : "";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

  const user = await getCurrentUser();
  if (user) {
    redirect(safeNext);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>สร้างบัญชีใหม่</CardTitle>
        <CardDescription>
          เริ่มต้นจัดการเงินกองกลางอย่างโปร่งใสในไม่กี่ขั้นตอน
        </CardDescription>
      </CardHeader>
      <CardContent>
        <RegisterForm nextUrl={safeNext} />
      </CardContent>
    </Card>
  );
}

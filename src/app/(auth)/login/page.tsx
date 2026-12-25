import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentUser } from "@/modules/auth/auth.guard";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ",
};

export const dynamic = "force-dynamic";

export default async function LoginPage({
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
        <CardTitle>เข้าสู่ระบบ</CardTitle>
        <CardDescription>ยินดีต้อนรับกลับมาที่กองกลาง</CardDescription>
      </CardHeader>
      <CardContent>
        <LoginForm nextUrl={safeNext} />
      </CardContent>
    </Card>
  );
}

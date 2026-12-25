import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { Alert } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { extractInviteToken } from "@/lib/invite-redirect";
import { getCurrentUser } from "@/modules/auth/auth.guard";
import { createMembershipService } from "@/modules/memberships/membership.service";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ",
};

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; invite?: string }>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : "";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";
  const inviteToken = extractInviteToken(params.invite, rawNext);

  const user = await getCurrentUser();
  if (user) {
    redirect(
      inviteToken ? `/invite/${encodeURIComponent(inviteToken)}` : safeNext
    );
  }

  let invitePreview = null;
  if (inviteToken) {
    try {
      invitePreview =
        await createMembershipService().previewInvitation(inviteToken);
    } catch {
      invitePreview = null;
    }
  }

  const activeInvitePreview =
    invitePreview && invitePreview.status === "PENDING" ? invitePreview : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {activeInvitePreview
            ? `เข้าสู่ระบบเพื่อเข้าร่วม ${activeInvitePreview.organizationName}`
            : "เข้าสู่ระบบ"}
        </CardTitle>
        <CardDescription>
          {activeInvitePreview
            ? `บทบาท: ${activeInvitePreview.roleLabel} — ระบบจะดึงคุณเข้ากลุ่มให้อัตโนมัติทันทีที่เข้าสู่ระบบ`
            : "ยินดีต้อนรับกลับมาที่กองกลาง"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {activeInvitePreview ? (
          <Alert variant="info">
            กำลังเข้าร่วมกลุ่ม{" "}
            <strong>{activeInvitePreview.organizationName}</strong> อัตโนมัติ
            {activeInvitePreview.emailRestricted
              ? " (กรุณาใช้อีเมลที่ได้รับเชิญ)"
              : " (ไม่ต้องกรอกรหัสเข้าร่วม)"}
          </Alert>
        ) : inviteToken ? (
          <Alert variant="warning">
            ลิงก์คำเชิญนี้อาจถูกใช้งานไปแล้วหรือหมดอายุ คุณยังสามารถเข้าสู่ระบบได้ตามปกติ
          </Alert>
        ) : null}
        <LoginForm
          nextUrl={safeNext}
          inviteToken={activeInvitePreview ? inviteToken : null}
          inviteOrgName={activeInvitePreview?.organizationName ?? null}
        />
      </CardContent>
    </Card>
  );
}

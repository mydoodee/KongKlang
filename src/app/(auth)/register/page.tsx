import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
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
  title: "สมัครสมาชิก",
};

export const dynamic = "force-dynamic";

export default async function RegisterPage({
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
            ? `สมัครเพื่อเข้าร่วม ${activeInvitePreview.organizationName}`
            : "สร้างบัญชีใหม่"}
        </CardTitle>
        <CardDescription>
          {activeInvitePreview
            ? `บทบาท: ${activeInvitePreview.roleLabel} — ระบบจะดึงคุณเข้ากลุ่มให้อัตโนมัติทันทีที่สมัครเสร็จ โดยไม่ต้องกรอกรหัสเข้าร่วม`
            : "เริ่มต้นจัดการเงินกองกลางอย่างโปร่งใสในไม่กี่ขั้นตอน"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {activeInvitePreview ? (
          <Alert variant="info">
            คุณกำลังสมัครผ่านลิงก์เชิญเข้ากลุ่ม{" "}
            <strong>{activeInvitePreview.organizationName}</strong>
            {activeInvitePreview.emailRestricted
              ? " (กรุณาใช้อีเมลที่ได้รับเชิญ)"
              : " (ไม่ต้องกรอกรหัสเข้าร่วม)"}
          </Alert>
        ) : inviteToken ? (
          <Alert variant="warning">
            ลิงก์คำเชิญนี้อาจถูกใช้งานไปแล้วหรือหมดอายุ คุณยังสามารถสร้างบัญชีได้ตามปกติ
          </Alert>
        ) : null}
        <RegisterForm
          nextUrl={safeNext}
          inviteToken={activeInvitePreview ? inviteToken : null}
          inviteOrgName={activeInvitePreview?.organizationName ?? null}
        />
      </CardContent>
    </Card>
  );
}

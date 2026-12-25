import type { Metadata } from "next";
import Link from "next/link";
import { AcceptInviteCard } from "@/components/invitations/accept-invite-card";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/ui/state-view";
import { getCurrentUser } from "@/modules/auth/auth.guard";
import { createMembershipService } from "@/modules/memberships/membership.service";

export const metadata: Metadata = {
  title: "ตอบรับคำเชิญ",
};

export const dynamic = "force-dynamic";

export default async function InviteAcceptPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  const initialError = typeof sp.error === "string" ? sp.error : null;
  const user = await getCurrentUser();
  const membershipService = createMembershipService();

  let preview = null;
  try {
    preview = await membershipService.previewInvitation(token);
  } catch {
    preview = null;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[#FFF9FA] px-4 py-8 sm:justify-center sm:py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link href="/">
            <BrandLogo />
          </Link>
        </div>

        {preview ? (
          <AcceptInviteCard
            token={token}
            preview={preview}
            isAuthenticated={Boolean(user)}
            currentEmail={user?.email}
            initialError={initialError}
          />
        ) : (
          <StateView
            kind="error"
            title="ไม่พบคำเชิญนี้"
            description="ลิงก์หรือรหัสเชิญอาจไม่ถูกต้องหรือถูกยกเลิกไปแล้ว"
            action={
              <Link href="/">
                <Button variant="secondary" size="lg">
                  กลับหน้าหลัก
                </Button>
              </Link>
            }
          />
        )}
      </div>
    </div>
  );
}

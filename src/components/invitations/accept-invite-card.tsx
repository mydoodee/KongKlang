"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ORG_TYPE_LABELS } from "@/lib/formatters";
import { getJoinedDestination } from "@/lib/invite-redirect";
import type { InvitationPreviewDTO } from "@/modules/memberships/membership.service";

interface AcceptInviteCardProps {
  token: string;
  preview: InvitationPreviewDTO;
  isAuthenticated: boolean;
  currentEmail?: string;
  initialError?: string | null;
}

export function AcceptInviteCard({
  token,
  preview,
  isAuthenticated,
  currentEmail,
  initialError = null,
}: AcceptInviteCardProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(initialError);

  const isPending = preview.status === "PENDING";

  async function handleAccept() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/invitations/${encodeURIComponent(token)}/accept`,
        { method: "POST" }
      );
      const json = (await res.json()) as {
        data?: {
          organizationId: string;
          organizationType?: string;
          fundId: string | null;
        };
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "ไม่สามารถตอบรับคำเชิญได้");
        return;
      }
      router.push(
        getJoinedDestination({
          organizationId: json.data?.organizationId ?? preview.organizationId,
          organizationType:
            json.data?.organizationType ?? preview.organizationType,
          fundId: json.data?.fundId ?? null,
        })
      );
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBE8EF] text-[#D96C91]">
          <Users className="h-6 w-6" aria-hidden="true" />
        </div>
        <CardTitle>คำเชิญเข้าร่วม {preview.organizationName}</CardTitle>
        <CardDescription>
          {ORG_TYPE_LABELS[preview.organizationType] ?? preview.organizationType}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">บทบาท: {preview.roleLabel}</Badge>
          <Badge variant={isPending ? "success" : "warning"}>
            สถานะ: {preview.status}
          </Badge>
        </div>

        {error ? <Alert variant="danger">{error}</Alert> : null}

        {!isPending ? (
          <Alert variant="warning">
            คำเชิญนี้ไม่สามารถใช้งานได้แล้ว (สถานะ: {preview.status})
          </Alert>
        ) : !isAuthenticated ? (
          <div className="space-y-3">
            <Alert variant="info">
              สมัครสมาชิกหรือเข้าสู่ระบบจากลิงก์นี้ได้เลย ระบบจะดึงคุณเข้ากลุ่ม{" "}
              <strong>{preview.organizationName}</strong> ให้อัตโนมัติโดยไม่ต้องกรอกรหัสเข้าร่วม
            </Alert>
            <div className="grid gap-2 sm:grid-cols-2">
              <Link href={`/register?invite=${encodeURIComponent(token)}`}>
                <Button size="lg" fullWidth>
                  สมัครสมาชิกและเข้าร่วม
                </Button>
              </Link>
              <Link href={`/login?invite=${encodeURIComponent(token)}`}>
                <Button variant="secondary" size="lg" fullWidth>
                  เข้าสู่ระบบเพื่อเข้าร่วม
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-[#82747A]">
              คุณกำลังเข้าสู่ระบบด้วยบัญชี{" "}
              <strong className="text-[#382D32]">{currentEmail}</strong>
            </p>
            <Button
              size="lg"
              fullWidth
              loading={submitting}
              onClick={handleAccept}
            >
              {submitting ? "กำลังเข้าร่วม..." : "ตอบรับคำเชิญและเข้าร่วม"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

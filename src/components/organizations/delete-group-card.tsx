"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface DeleteGroupCardProps {
  organizationId: string;
  organizationName: string;
}

export function DeleteGroupCard({
  organizationId,
  organizationName,
}: DeleteGroupCardProps) {
  const router = useRouter();
  const [confirming, setConfirming] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/organizations/${organizationId}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "ไม่สามารถลบกลุ่มได้");
        return;
      }
      router.push("/groups");
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card className="border-[#C65C64]/35">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base text-[#C65C64]">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          ลบกลุ่มถาวร (เฉพาะผู้สร้างกลุ่ม)
        </CardTitle>
        <CardDescription>
          การลบกลุ่มจะลบข้อมูลกองกลาง รายการรับ–จ่าย สลิป และสมาชิกทั้งหมดในกลุ่ม{" "}
          <strong>&ldquo;{organizationName}&rdquo;</strong> อย่างถาวรและไม่สามารถกู้คืนได้
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error ? <Alert variant="danger">{error}</Alert> : null}

        {!confirming ? (
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => setConfirming(true)}
            className="border-[#C65C64]/50 text-[#C65C64] hover:bg-[#C65C64]/10"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            ลบกลุ่มนี้
          </Button>
        ) : (
          <div className="space-y-3 rounded-2xl border border-[#C65C64]/40 bg-[#C65C64]/5 p-4">
            <p className="flex items-start gap-2 text-sm font-medium text-[#8E353D]">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                ยืนยันการลบกลุ่ม <strong>&ldquo;{organizationName}&rdquo;</strong>{" "}
                ใช่หรือไม่? ข้อมูลทั้งหมดในกลุ่มจะถูกลบทันที
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="danger"
                size="md"
                loading={deleting}
                onClick={handleDelete}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {deleting ? "กำลังลบกลุ่ม..." : "ยืนยันลบกลุ่มถาวร"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={deleting}
                onClick={() => setConfirming(false)}
              >
                ยกเลิก
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

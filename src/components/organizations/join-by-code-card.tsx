"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getJoinedDestination } from "@/lib/invite-redirect";

export function JoinByCodeCard() {
  const router = useRouter();
  const [code, setCode] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = code.trim();
    if (!cleaned) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/invitations/${encodeURIComponent(cleaned)}/accept`,
        { method: "POST" }
      );
      const json = (await res.json()) as {
        data?: {
          organizationId: string;
          organizationType?: string;
          fundId?: string | null;
        };
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "ไม่สามารถเข้าร่วมด้วยรหัสนี้ได้");
        return;
      }
      setCode("");
      router.push(
        json.data?.organizationId
          ? getJoinedDestination({
              organizationId: json.data.organizationId,
              organizationType: json.data.organizationType,
              fundId: json.data.fundId ?? null,
            })
          : "/groups"
      );
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
          เข้าร่วมด้วยรหัสเชิญ
        </CardTitle>
        <CardDescription>
          มีรหัสเชิญจากเพื่อนหรือองค์กร? กรอกรหัส เช่น KK-7X4M9P
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleJoin} className="space-y-3">
          {error ? <Alert variant="danger">{error}</Alert> : null}
          <div>
            <Label htmlFor="invite-code-input">รหัสเชิญ</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="invite-code-input"
                placeholder="KK-XXXXXX"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="uppercase tracking-wider"
              />
              <Button
                type="submit"
                size="lg"
                loading={loading}
                className="sm:shrink-0"
              >
                เข้าร่วม
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

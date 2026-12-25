"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { PublicUser } from "@/modules/auth/auth.service";

export function ProfileForm({ user }: { user: PublicUser }) {
  const router = useRouter();
  const [displayName, setDisplayName] = React.useState(user.displayName);
  const [phone, setPhone] = React.useState(user.phone ?? "");
  const [locale, setLocale] = React.useState<"th" | "en">(
    user.locale === "en" ? "en" : "th"
  );
  const [timezone, setTimezone] = React.useState(user.timezone || "Asia/Bangkok");
  const [saving, setSaving] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/v1/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          phone,
          locale,
          timezone,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "บันทึกโปรไฟล์ไม่สำเร็จ",
        });
        return;
      }
      setMessage({ type: "success", text: "บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว" });
      router.refresh();
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setSaving(false);
    }
  }

  async function handleResendVerification() {
    setResending(true);
    setMessage(null);
    try {
      const res = await fetch("/api/v1/auth/resend-verification", {
        method: "POST",
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "ส่งอีเมลยืนยันไม่สำเร็จ",
        });
        return;
      }
      setMessage({
        type: "success",
        text: "ส่งอีเมลยืนยันไปยังกล่องจดหมายของคุณเรียบร้อยแล้ว",
      });
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="space-y-4">
      {message ? (
        <Alert variant={message.type}>{message.text}</Alert>
      ) : null}

      {!user.emailVerified ? (
        <Alert variant="warning" title="อีเมลยังไม่ได้รับการยืนยัน">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>กรุณายืนยันอีเมล {user.email} เพื่อความปลอดภัยของบัญชี</span>
            <Button
              variant="secondary"
              size="md"
              loading={resending}
              onClick={handleResendVerification}
            >
              <MailCheck className="h-4 w-4" aria-hidden="true" />
              ส่งอีเมลยืนยันอีกครั้ง
            </Button>
          </div>
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="profile-email">อีเมล</Label>
          <Input id="profile-email" value={user.email} disabled />
        </div>

        <div>
          <Label htmlFor="profile-name">ชื่อที่แสดง</Label>
          <Input
            id="profile-name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            required
          />
        </div>

        <div>
          <Label htmlFor="profile-phone">เบอร์โทร (ไม่บังคับ)</Label>
          <Input
            id="profile-phone"
            type="tel"
            placeholder="08x-xxx-xxxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="profile-locale">ภาษา</Label>
            <Select
              id="profile-locale"
              value={locale}
              onChange={(e) =>
                setLocale(e.target.value === "en" ? "en" : "th")
              }
            >
              <option value="th">ภาษาไทย (TH)</option>
              <option value="en">English (EN)</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="profile-timezone">เขตเวลา</Label>
            <Select
              id="profile-timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
            >
              <option value="Asia/Bangkok">Asia/Bangkok (UTC+7)</option>
              <option value="Asia/Tokyo">Asia/Tokyo (UTC+9)</option>
              <option value="UTC">UTC</option>
            </Select>
          </div>
        </div>

        <Button type="submit" size="lg" loading={saving}>
          {saving ? "กำลังบันทึก..." : "บันทึกโปรไฟล์"}
        </Button>
      </form>
    </div>
  );
}

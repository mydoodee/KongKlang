"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/ui/state-view";

export function VerifyEmailView({ token }: { token: string }) {
  const [status, setStatus] = React.useState<"loading" | "success" | "error">(
    token ? "loading" : "error"
  );
  const [message, setMessage] = React.useState<string>(
    token ? "" : "ไม่พบรหัสยืนยันอีเมลในลิงก์นี้"
  );

  React.useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;
    async function verify() {
      try {
        const response = await fetch("/api/v1/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const json = (await response.json()) as {
          error?: { message?: string };
        };
        if (cancelled) return;
        if (!response.ok) {
          setStatus("error");
          setMessage(
            json.error?.message ?? "ลิงก์ยืนยันอีเมลไม่ถูกต้องหรือหมดอายุแล้ว"
          );
          return;
        }
        setStatus("success");
      } catch {
        if (cancelled) return;
        setStatus("error");
        setMessage("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
      }
    }

    void verify();
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (status === "loading") {
    return (
      <StateView
        kind="loading"
        title="กำลังยืนยันอีเมลของคุณ..."
        description="กรุณารอสักครู่"
        className="border-0 p-4"
      />
    );
  }

  if (status === "success") {
    return (
      <StateView
        kind="success"
        title="ยืนยันอีเมลเรียบร้อยแล้ว"
        description="บัญชี KongKlang ของคุณได้รับการยืนยันเรียบร้อย พร้อมใช้งานแล้ว"
        className="border-0 p-4"
        action={
          <Link href="/dashboard">
            <Button size="lg">ไปยังหน้าหลัก</Button>
          </Link>
        }
      />
    );
  }

  return (
    <StateView
      kind="error"
      title="ยืนยันอีเมลไม่สำเร็จ"
      description={message}
      className="border-0 p-4"
      action={
        <Link href="/login">
          <Button variant="secondary" size="lg">
            กลับไปหน้าเข้าสู่ระบบ
          </Button>
        </Link>
      }
    />
  );
}

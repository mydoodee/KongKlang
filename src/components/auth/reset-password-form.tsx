"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordSchema } from "@/modules/auth/auth.validation";

const resetFormSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "กรุณายืนยันรหัสผ่านใหม่"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "รหัสผ่านทั้งสองช่องไม่ตรงกัน",
    path: ["confirmPassword"],
  });

type ResetFormValues = z.infer<typeof resetFormSchema>;

export function ResetPasswordForm({ token }: { token: string }) {
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [completed, setCompleted] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetFormSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  if (!token) {
    return (
      <div className="space-y-4">
        <Alert variant="danger" title="ลิงก์ไม่ถูกต้อง">
          ไม่พบรหัสยืนยันสำหรับตั้งรหัสผ่านใหม่ กรุณาขอลิงก์ใหม่อีกครั้ง
        </Alert>
        <Link href="/forgot-password" className="block">
          <Button variant="secondary" size="lg" fullWidth>
            ขอลิงก์ตั้งรหัสผ่านใหม่
          </Button>
        </Link>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="space-y-4">
        <Alert variant="success" title="ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว">
          คุณสามารถเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้ทันที
        </Alert>
        <Link href="/login" className="block">
          <Button size="lg" fullWidth>
            ไปที่หน้าเข้าสู่ระบบ
          </Button>
        </Link>
      </div>
    );
  }

  async function onSubmit(values: ResetFormValues) {
    setServerError(null);
    try {
      const response = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: values.newPassword }),
      });
      const json = (await response.json()) as {
        error?: { message?: string };
      };
      if (!response.ok) {
        setServerError(json.error?.message ?? "ตั้งรหัสผ่านใหม่ไม่สำเร็จ");
        return;
      }
      setCompleted(true);
    } catch {
      setServerError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {serverError ? <Alert variant="danger">{serverError}</Alert> : null}

      <div>
        <Label htmlFor="reset-password">รหัสผ่านใหม่</Label>
        <Input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          placeholder="อย่างน้อย 8 ตัวอักษร (ตัวอักษร + ตัวเลข)"
          hasError={Boolean(errors.newPassword)}
          {...register("newPassword")}
        />
        {errors.newPassword ? (
          <p className="mt-1.5 text-xs text-[#C65C64]">
            {errors.newPassword.message}
          </p>
        ) : null}
      </div>

      <div>
        <Label htmlFor="reset-confirm">ยืนยันรหัสผ่านใหม่</Label>
        <Input
          id="reset-confirm"
          type="password"
          autoComplete="new-password"
          placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
          hasError={Boolean(errors.confirmPassword)}
          {...register("confirmPassword")}
        />
        {errors.confirmPassword ? (
          <p className="mt-1.5 text-xs text-[#C65C64]">
            {errors.confirmPassword.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
        {isSubmitting ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}
      </Button>
    </form>
  );
}

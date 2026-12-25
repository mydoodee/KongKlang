"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerSchema } from "@/modules/auth/auth.validation";

const registerFormSchema = registerSchema
  .extend({
    confirmPassword: z.string().min(1, "กรุณายืนยันรหัสผ่าน"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "รหัสผ่านทั้งสองช่องไม่ตรงกัน",
    path: ["confirmPassword"],
  });

type RegisterFormValues = z.infer<typeof registerFormSchema>;

export function RegisterForm({ nextUrl = "/dashboard" }: { nextUrl?: string }) {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    try {
      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: values.displayName,
          email: values.email,
          password: values.password,
        }),
      });
      const json = (await response.json()) as {
        error?: { message?: string };
      };
      if (!response.ok) {
        setServerError(json.error?.message ?? "สมัครสมาชิกไม่สำเร็จ");
        return;
      }
      router.push(nextUrl);
      router.refresh();
    } catch {
      setServerError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {serverError ? <Alert variant="danger">{serverError}</Alert> : null}

      <div>
        <Label htmlFor="register-name">ชื่อที่แสดง</Label>
        <Input
          id="register-name"
          type="text"
          autoComplete="name"
          placeholder="เช่น มินตรา หรือ พี่ต้น"
          hasError={Boolean(errors.displayName)}
          {...register("displayName")}
        />
        {errors.displayName ? (
          <p className="mt-1.5 text-xs text-[#C65C64]">
            {errors.displayName.message}
          </p>
        ) : null}
      </div>

      <div>
        <Label htmlFor="register-email">อีเมล</Label>
        <Input
          id="register-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          hasError={Boolean(errors.email)}
          {...register("email")}
        />
        {errors.email ? (
          <p className="mt-1.5 text-xs text-[#C65C64]">{errors.email.message}</p>
        ) : null}
      </div>

      <div>
        <Label htmlFor="register-password">รหัสผ่าน</Label>
        <Input
          id="register-password"
          type="password"
          autoComplete="new-password"
          placeholder="อย่างน้อย 8 ตัวอักษร (ตัวอักษร + ตัวเลข)"
          hasError={Boolean(errors.password)}
          {...register("password")}
        />
        {errors.password ? (
          <p className="mt-1.5 text-xs text-[#C65C64]">
            {errors.password.message}
          </p>
        ) : null}
      </div>

      <div>
        <Label htmlFor="register-confirm-password">ยืนยันรหัสผ่าน</Label>
        <Input
          id="register-confirm-password"
          type="password"
          autoComplete="new-password"
          placeholder="กรอกรหัสผ่านอีกครั้ง"
          hasError={Boolean(errors.confirmPassword)}
          {...register("confirmPassword")}
        />
        {errors.confirmPassword ? (
          <p className="mt-1.5 text-xs text-[#C65C64]">
            {errors.confirmPassword.message}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        size="lg"
        fullWidth
        loading={isSubmitting}
        className="mt-2"
      >
        {isSubmitting ? "กำลังสร้างบัญชี..." : "สมัครสมาชิก"}
      </Button>

      <p className="pt-2 text-center text-sm text-[#82747A]">
        มีบัญชีอยู่แล้ว?{" "}
        <Link
          href={
            nextUrl !== "/dashboard"
              ? `/login?next=${encodeURIComponent(nextUrl)}`
              : "/login"
          }
          className="font-semibold text-[#D96C91] hover:text-[#C85B80] hover:underline"
        >
          เข้าสู่ระบบ
        </Link>
      </p>
    </form>
  );
}

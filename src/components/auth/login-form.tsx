"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getJoinedDestination } from "@/lib/invite-redirect";
import { loginSchema } from "@/modules/auth/auth.validation";
import { z } from "zod";

const loginFormSchema = loginSchema.omit({ inviteToken: true });
type LoginFormValues = z.infer<typeof loginFormSchema>;

interface LoginFormProps {
  nextUrl?: string;
  inviteToken?: string | null;
  inviteOrgName?: string | null;
}

export function LoginForm({
  nextUrl = "/dashboard",
  inviteToken = null,
  inviteOrgName = null,
}: LoginFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          ...(inviteToken ? { inviteToken } : {}),
        }),
      });
      const json = (await response.json()) as {
        data?: {
          joinedOrganizationId?: string;
          joinedOrganizationType?: string;
          joinedFundId?: string | null;
          inviteError?: string;
        };
        error?: { message?: string };
      };
      if (!response.ok) {
        setServerError(json.error?.message ?? "เข้าสู่ระบบไม่สำเร็จ");
        return;
      }
      if (json.data?.joinedOrganizationId) {
        router.push(
          getJoinedDestination({
            organizationId: json.data.joinedOrganizationId,
            organizationType: json.data.joinedOrganizationType,
            fundId: json.data.joinedFundId ?? null,
          })
        );
      } else if (json.data?.inviteError && inviteToken) {
        router.push(
          `/invite/${encodeURIComponent(inviteToken)}?error=${encodeURIComponent(json.data.inviteError)}`
        );
      } else {
        router.push(nextUrl);
      }
      router.refresh();
    } catch {
      setServerError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    }
  }

  const registerHref = inviteToken
    ? `/register?invite=${encodeURIComponent(inviteToken)}`
    : nextUrl !== "/dashboard"
      ? `/register?next=${encodeURIComponent(nextUrl)}`
      : "/register";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {serverError ? <Alert variant="danger">{serverError}</Alert> : null}

      <div>
        <Label htmlFor="login-email">อีเมล</Label>
        <Input
          id="login-email"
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
        <div className="mb-1.5 flex items-center justify-between">
          <Label htmlFor="login-password" className="mb-0">
            รหัสผ่าน
          </Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-[#D96C91] hover:text-[#C85B80] hover:underline"
          >
            ลืมรหัสผ่าน?
          </Link>
        </div>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          placeholder="กรอกรหัสผ่านของคุณ"
          hasError={Boolean(errors.password)}
          {...register("password")}
        />
        {errors.password ? (
          <p className="mt-1.5 text-xs text-[#C65C64]">
            {errors.password.message}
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
        {isSubmitting
          ? inviteOrgName
            ? "กำลังเข้าสู่ระบบและเข้ากลุ่ม..."
            : "กำลังเข้าสู่ระบบ..."
          : inviteOrgName
            ? "เข้าสู่ระบบและเข้าร่วมกลุ่ม"
            : "เข้าสู่ระบบ"}
      </Button>

      <p className="pt-2 text-center text-sm text-[#82747A]">
        ยังไม่มีบัญชี?{" "}
        <Link
          href={registerHref}
          className="font-semibold text-[#D96C91] hover:text-[#C85B80] hover:underline"
        >
          สมัครสมาชิก
        </Link>
      </p>
    </form>
  );
}

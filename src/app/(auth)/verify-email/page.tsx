import type { Metadata } from "next";
import { VerifyEmailView } from "@/components/auth/verify-email-view";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "ยืนยันอีเมล",
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>ยืนยันอีเมล</CardTitle>
      </CardHeader>
      <CardContent>
        <VerifyEmailView token={token} />
      </CardContent>
    </Card>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "ออฟไลน์",
};

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#FFF9FA] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandLogo />
        </div>
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FBE8EF] text-[#D96C91]">
              <WifiOff className="h-7 w-7" aria-hidden="true" />
            </div>
            <CardTitle>ขณะนี้คุณกำลังออฟไลน์</CardTitle>
            <CardDescription>
              ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ของกองกลางได้ในขณะนี้
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-center text-sm text-[#82747A]">
            <p>
              เพื่อความถูกต้องของบัญชีเงินกองกลาง ระบบจะไม่แสดงยอดเงินเก่าแทนยอดล่าสุด
              และจะไม่บันทึกรายการเงินเข้า/ออกแบบออฟไลน์โดยไม่ได้รับการยืนยันจากเซิร์ฟเวอร์
            </p>
            <Link href="/dashboard" className="block">
              <Button size="lg" fullWidth>
                ลองเชื่อมต่อใหม่อีกครั้ง
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

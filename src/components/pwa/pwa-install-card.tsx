"use client";

import { CheckCircle2, Download, Smartphone } from "lucide-react";
import { usePwa } from "@/components/pwa/pwa-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function PwaInstallCard() {
  const { isOnline, canInstall, isStandalone, promptInstall } = usePwa();

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Smartphone
              className="h-4 w-4 text-[#D96C91]"
              aria-hidden="true"
            />
            ติดตั้งเป็นแอปบนมือถือ (PWA)
          </CardTitle>
          <Badge variant={isOnline ? "success" : "warning"}>
            {isOnline ? "ออนไลน์" : "ออฟไลน์"}
          </Badge>
        </div>
        <CardDescription>
          เพิ่ม KongKlang ไว้บนหน้าจอโฮมของ iPhone (Safari) หรือ Android (Chrome)
          โดยไม่ต้องดาวน์โหลดผ่านสโตร์
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-[#82747A]">
        {isStandalone ? (
          <div className="flex items-center gap-2 rounded-xl border border-[#39866A]/30 bg-[#39866A]/5 p-3 text-[#39866A]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>คุณกำลังใช้งาน KongKlang ในโหมดแอป (PWA) เรียบร้อยแล้ว</span>
          </div>
        ) : canInstall ? (
          <Button size="lg" onClick={promptInstall}>
            <Download className="h-4 w-4" aria-hidden="true" />
            ติดตั้งแอป KongKlang ลงเครื่อง
          </Button>
        ) : (
          <div className="space-y-2 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3.5 text-xs">
            <p>
              <strong className="text-[#382D32]">iOS (Safari):</strong> กดปุ่ม{" "}
              <em>แชร์ (Share)</em> ด้านล่าง → เลือก{" "}
              <em>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</em>
            </p>
            <p>
              <strong className="text-[#382D32]">Android (Chrome):</strong>{" "}
              กดเมนู <em>⋮</em> มุมขวาบน → เลือก{" "}
              <em>ติดตั้งแอป / เพิ่มลงในหน้าจอหลัก</em>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import {
  CuteFundDrumIcon,
  CuteReceiptIcon,
  CuteShieldIcon,
} from "@/components/icons/cute-icons";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentUser } from "@/modules/auth/auth.guard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-dvh bg-[#FFF9FA]">
      <header className="border-b border-[#F0E4E8] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="md">
                เข้าสู่ระบบ
              </Button>
            </Link>
            <Link href="/register">
              <Button size="md">เริ่มใช้งาน</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
        <section className="mx-auto max-w-2xl text-center">
          <div className="mx-auto mb-5 flex h-28 w-28 items-center justify-center overflow-hidden rounded-3xl border border-[#F0E4E8] bg-white shadow-[0_12px_28px_-10px_rgba(217,108,145,0.35)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-kongklang.jpg"
              alt="KongKlang กองกลาง"
              className="h-full w-full object-cover"
            />
          </div>
          <Badge variant="primary" className="mb-4">
            รวมเงิน ใช้ร่วมกัน ตรวจสอบได้
          </Badge>
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#382D32] sm:text-4xl">
            จัดการเงินกองกลางอย่างอบอุ่น เรียบง่าย และโปร่งใส
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#82747A]">
            สำหรับกลุ่มเพื่อน ทริปท่องเที่ยว ครอบครัว แผนก และองค์กร
            เห็นเงินเข้า เงินออก และยอดคงเหลือชุดเดียวกันได้ทุกที่บนมือถือ
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link href="/register" className="w-full sm:w-auto">
              <Button size="lg" fullWidth className="sm:px-8">
                <span>สร้างบัญชีฟรี</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button variant="secondary" size="lg" fullWidth className="sm:px-8">
                เข้าสู่ระบบ
              </Button>
            </Link>
          </div>
        </section>

        <section className="mt-12 grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FBE8EF]">
                <CuteFundDrumIcon className="h-7 w-7" />
              </div>
              <h2 className="text-base font-semibold text-[#382D32]">
                เงินกองกลาง (Shared Fund)
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#82747A]">
                รวบรวมเงินจากสมาชิก บันทึกการใช้จ่ายพร้อมหลักฐาน
                และดูยอดคงเหลือที่คำนวณจากบัญชีจริง
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF7F2]">
                <CuteReceiptIcon className="h-7 w-7" />
              </div>
              <h2 className="text-base font-semibold text-[#382D32]">
                หารค่าใช้จ่าย (Shared Expense)
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#82747A]">
                ใครสำรองจ่ายก่อนก็บันทึกได้ ระบบช่วยคำนวณส่วนแบ่งและสรุปยอดคืนระหว่างสมาชิก
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF7F2]">
                <CuteShieldIcon className="h-7 w-7" />
              </div>
              <h2 className="text-base font-semibold text-[#382D32]">
                ตรวจสอบย้อนหลังได้
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#82747A]">
                แยกระบบสิทธิ์ตามกลุ่มและกองทุน พร้อมประวัติการใช้งานที่โปร่งใสและปลอดภัย
              </p>
            </CardContent>
          </Card>
        </section>

        <p className="mt-10 text-center text-xs leading-relaxed text-[#82747A]">
          KongKlang เป็นระบบบันทึกและบริหารข้อมูลเงินกองกลาง ไม่ใช่ธนาคาร
          และไม่ได้ถือครองเงินแทนผู้ใช้
        </p>
      </main>
    </div>
  );
}

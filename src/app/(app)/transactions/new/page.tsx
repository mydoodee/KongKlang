import type { Metadata } from "next";
import Link from "next/link";
import { QuickTransactionPicker } from "@/components/financial/quick-transaction-picker";
import { Button } from "@/components/ui/button";
import { StateView } from "@/components/ui/state-view";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createFundsService } from "@/modules/funds/funds.service";

export const metadata: Metadata = {
  title: "เพิ่มรายการ",
};

export const dynamic = "force-dynamic";

export default async function QuickNewTransactionPage() {
  const user = await requirePageUser();
  const funds = await createFundsService().listUserFunds(user.id);
  const activeFunds = funds.filter((f) => f.status === "ACTIVE");

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#382D32]">เพิ่มรายการเงิน</h1>
        <p className="mt-1 text-sm text-[#82747A]">
          บันทึกเงินเข้า แจ้งโอน หรือบันทึกรายจ่ายเข้าสู่สมุดบัญชีของกองกลาง
        </p>
      </div>

      {activeFunds.length === 0 ? (
        <StateView
          kind="empty"
          title="ยังไม่มีกองกลางที่เปิดใช้งาน"
          description="สร้างกองกลางก่อนจึงจะสามารถบันทึกเงินเข้าหรือรายจ่ายได้"
          action={
            <Link href="/funds/new">
              <Button size="lg">สร้างกองกลาง</Button>
            </Link>
          }
        />
      ) : (
        <QuickTransactionPicker funds={activeFunds} />
      )}
    </div>
  );
}

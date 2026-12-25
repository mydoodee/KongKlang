"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { FundSummaryDTO } from "@/modules/funds/funds.service";

export function QuickTransactionPicker({ funds }: { funds: FundSummaryDTO[] }) {
  const router = useRouter();
  const [selectedFundId, setSelectedFundId] = React.useState(funds[0]?.id ?? "");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">เลือกกองกลางที่ต้องการทำรายการ</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor="quick-fund">กองกลาง</Label>
          <Select
            id="quick-fund"
            value={selectedFundId}
            onChange={(e) => setSelectedFundId(e.target.value)}
          >
            {funds.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.organizationName})
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Button
            size="lg"
            fullWidth
            onClick={() =>
              router.push(`/funds/${selectedFundId}/transactions?action=in`)
            }
            className="bg-[#39866A] hover:bg-[#2F7058] shadow-none"
          >
            <ArrowDownLeft className="h-5 w-5" aria-hidden="true" />
            บันทึกเงินเข้า / แจ้งโอน
          </Button>
          <Button
            variant="danger"
            size="lg"
            fullWidth
            onClick={() =>
              router.push(`/funds/${selectedFundId}/transactions?action=out`)
            }
          >
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
            บันทึกรายจ่าย
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

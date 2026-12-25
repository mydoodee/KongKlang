"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, ShieldAlert, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StateView } from "@/components/ui/state-view";
import { formatCurrency } from "@/lib/formatters";
import type { ApprovalQueueItemDTO } from "@/modules/approvals/approvals.service";

interface ApprovalQueueProps {
  fundId: string;
  pending: ApprovalQueueItemDTO[];
  history: ApprovalQueueItemDTO[];
}

export function ApprovalQueue({
  fundId,
  pending,
  history,
}: ApprovalQueueProps) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [comments, setComments] = React.useState<Record<string, string>>({});
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  async function submitDecision(
    expenseId: string,
    decision: "APPROVED" | "REJECTED"
  ) {
    setBusyId(expenseId);
    setMessage(null);
    const comment = comments[expenseId] ?? "";
    try {
      const res = await fetch(
        `/api/v1/funds/${fundId}/approvals/${expenseId}/decide`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": `decide-${expenseId}-${decision}`,
          },
          body: JSON.stringify({ decision, comment }),
        }
      );
      const json = (await res.json()) as {
        data?: { approval: { expenseStatus: string } };
        error?: { message?: string };
      };
      if (!res.ok) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "ไม่สามารถบันทึกผลการอนุมัติได้",
        });
        return;
      }
      setMessage({
        type: "success",
        text:
          decision === "APPROVED"
            ? json.data?.approval.expenseStatus === "POSTED"
              ? "อนุมัติครบถ้วนและลงบัญชี Double-entry เรียบร้อยแล้ว"
              : "บันทึกการอนุมัติเรียบร้อยแล้ว"
            : "ปฏิเสธคำขอรายจ่ายเรียบร้อยแล้ว",
      });
      router.refresh();
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {message ? <Alert variant={message.type}>{message.text}</Alert> : null}

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#382D32]">
          <Clock className="h-5 w-5 text-[#C18A43]" aria-hidden="true" />
          รายการรออนุมัติ ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <StateView
            kind="empty"
            title="ไม่มีรายการที่รออนุมัติ"
            description="รายการรายจ่ายที่เกินวงเงินตามนโยบายกองทุนจะปรากฏที่นี่เพื่อให้ผู้อนุมัติพิจารณา"
          />
        ) : (
          <div className="space-y-3">
            {pending.map((item) => (
              <Card key={item.expenseId} className="border-[#C18A43]/35">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="warning">
                          อนุมัติแล้ว {item.approvedCount}/{item.requiredApprovals} คน
                        </Badge>
                        <Badge variant="neutral">{item.categoryName}</Badge>
                        {item.fundingSource === "OUT_OF_POCKET" ? (
                          <Badge variant="info">สำรองจ่าย</Badge>
                        ) : null}
                      </div>
                      <CardTitle className="mt-2 text-base">
                        {item.description}
                      </CardTitle>
                      <CardDescription>
                        บันทึกโดย {item.recordedByName}
                        {item.vendorName ? ` · ร้าน ${item.vendorName}` : ""}
                      </CardDescription>
                    </div>
                    <p className="text-xl font-bold text-[#C65C64] tabular-nums">
                      -{formatCurrency(item.amount, item.currency)}
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {item.records.length > 0 ? (
                    <div className="space-y-1.5 rounded-xl bg-[#FFF9FA] p-3 text-xs border border-[#F0E4E8]">
                      {item.records.map((r) => (
                        <p key={r.id} className="text-[#382D32]">
                          ขั้นที่ {r.stepNumber}:{" "}
                          <strong>{r.approverName}</strong> —{" "}
                          <span className="text-[#39866A] font-semibold">
                            อนุมัติแล้ว
                          </span>
                          {r.comment ? ` (${r.comment})` : ""}
                        </p>
                      ))}
                    </div>
                  ) : null}

                  {item.blockedBySeparationOfDuties ? (
                    <Alert variant="info">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        คุณเป็นผู้บันทึกรายการนี้ (Separation of Duties: ต้องให้ผู้อนุมัติท่านอื่นพิจารณา)
                      </span>
                    </Alert>
                  ) : item.alreadyDecidedByMe ? (
                    <Alert variant="success">
                      คุณได้อนุมัติรายการนี้ไปแล้ว รอผู้อนุมัติลำดับถัดไป
                    </Alert>
                  ) : item.canDecide ? (
                    <div className="space-y-2.5 pt-1">
                      <Input
                        placeholder="ความเห็นเพิ่มเติม (บังคับกรอกอย่างน้อย 3 ตัวอักษรหากปฏิเสธ)"
                        value={comments[item.expenseId] ?? ""}
                        onChange={(e) =>
                          setComments((prev) => ({
                            ...prev,
                            [item.expenseId]: e.target.value,
                          }))
                        }
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="md"
                          loading={busyId === item.expenseId}
                          onClick={() =>
                            submitDecision(item.expenseId, "APPROVED")
                          }
                          className="bg-[#39866A] hover:bg-[#2F7058] shadow-none"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          อนุมัติ
                        </Button>
                        <Button
                          variant="danger"
                          size="md"
                          loading={busyId === item.expenseId}
                          onClick={() =>
                            submitDecision(item.expenseId, "REJECTED")
                          }
                        >
                          <XCircle className="h-4 w-4" aria-hidden="true" />
                          ปฏิเสธ
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#82747A]">
                      รอผู้อนุมัติที่มีสิทธิ์ดำเนินการ
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {history.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[#382D32]">
            ประวัติการอนุมัติ ({history.length})
          </h2>
          <div className="space-y-2.5">
            {history.map((item) => (
              <Card key={item.expenseId}>
                <CardContent className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#382D32]">
                        {item.description}
                      </p>
                      <p className="text-xs text-[#82747A]">
                        โดย {item.recordedByName} · {item.categoryName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          item.status === "REJECTED" ? "danger" : "success"
                        }
                      >
                        {item.status}
                      </Badge>
                      <span className="font-bold text-[#382D32] tabular-nums">
                        {formatCurrency(item.amount, item.currency)}
                      </span>
                    </div>
                  </div>
                  {item.records.map((r) => (
                    <p key={r.id} className="text-xs text-[#82747A]">
                      ขั้นที่ {r.stepNumber}: {r.approverName} ({r.decision})
                      {r.comment ? ` — ${r.comment}` : ""}
                    </p>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

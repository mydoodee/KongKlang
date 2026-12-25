"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Filter, ShieldAlert } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { formatDateTimeTH } from "@/lib/formatters";
import type { AuditLogEntryDTO } from "@/modules/audit/audit.service";

interface AuditLogViewerProps {
  basePath: string;
  items: AuditLogEntryDTO[];
  total: number;
  initialAction?: string;
  initialEntityType?: string;
  initialFrom?: string;
  initialTo?: string;
}

const ENTITY_OPTIONS = [
  { value: "", label: "ทุกประเภทข้อมูล" },
  { value: "organization", label: "กลุ่ม/องค์กร" },
  { value: "organization_member", label: "สมาชิกองค์กร" },
  { value: "invitation", label: "คำเชิญ" },
  { value: "fund", label: "กองทุน" },
  { value: "fund_member", label: "สมาชิกกองทุน" },
  { value: "contribution", label: "เงินเข้า" },
  { value: "expense", label: "รายจ่าย" },
  { value: "transaction", label: "ธุรกรรม/Ledger" },
  { value: "approval", label: "การอนุมัติ" },
  { value: "settlement", label: "การเคลียร์ยอด" },
  { value: "attachment", label: "ไฟล์แนบ" },
];

export function AuditLogViewer({
  basePath,
  items,
  total,
  initialAction = "",
  initialEntityType = "",
  initialFrom = "",
  initialTo = "",
}: AuditLogViewerProps) {
  const router = useRouter();
  const [action, setAction] = React.useState(initialAction);
  const [entityType, setEntityType] = React.useState(initialEntityType);
  const [from, setFrom] = React.useState(initialFrom);
  const [to, setTo] = React.useState(initialTo);

  function handleFilter(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (action.trim()) params.set("action", action.trim());
    if (entityType) params.set("entityType", entityType);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const qs = params.toString();
    router.push(`${basePath}${qs ? `?${qs}` : ""}`);
  }

  function handleReset() {
    setAction("");
    setEntityType("");
    setFrom("");
    setTo("");
    router.push(basePath);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Filter className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
            ค้นหาประวัติการกระทำ (Audit Log — อ่านอย่างเดียว)
          </CardTitle>
          <CardDescription>
            บันทึกทุกการเปลี่ยนแปลงสิทธิ์ การอนุมัติ ธุรกรรม และการปิดกองทุน
            ไม่สามารถแก้ไขหรือลบจากหน้าจอผู้ใช้ได้ (พบทั้งหมด {total} รายการ)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleFilter}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
          >
            <div>
              <Label htmlFor="audit-entity">ประเภทข้อมูล</Label>
              <Select
                id="audit-entity"
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
              >
                {ENTITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="audit-action">รหัสการกระทำ (Action)</Label>
              <Input
                id="audit-action"
                placeholder="เช่น FUND_CLOSED"
                value={action}
                onChange={(e) => setAction(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="audit-from">ตั้งแต่วันที่</Label>
              <Input
                id="audit-from"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="audit-to">ถึงวันที่</Label>
              <Input
                id="audit-to"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="lg" className="flex-1">
                กรอง
              </Button>
              {action || entityType || from || to ? (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleReset}
                >
                  ล้าง
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <ShieldAlert
              className="h-8 w-8 text-[#D96C91]"
              aria-hidden="true"
            />
            <p className="mt-2 font-semibold text-[#382D32]">
              ไม่พบรายการ Audit Log ตามเงื่อนไขที่เลือก
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((log) => (
            <Card key={log.id}>
              <CardContent className="space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{log.action}</Badge>
                    <Badge variant="neutral">{log.entityType}</Badge>
                  </div>
                  <span className="text-xs text-[#82747A] tabular-nums">
                    {formatDateTimeTH(log.createdAt)}
                  </span>
                </div>

                <p className="text-sm text-[#382D32]">
                  ผู้ดำเนินการ:{" "}
                  <strong>{log.actorName ?? "ระบบ"}</strong>
                  {log.actorEmail ? (
                    <span className="text-xs text-[#82747A]">
                      {" "}
                      ({log.actorEmail})
                    </span>
                  ) : null}
                </p>

                {log.reason ? (
                  <p className="text-xs text-[#382D32]">
                    เหตุผล: <span className="text-[#82747A]">{log.reason}</span>
                  </p>
                ) : null}

                {log.oldValues || log.newValues ? (
                  <details className="rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-2.5 text-xs">
                    <summary className="cursor-pointer font-medium text-[#D96C91]">
                      ดูรายละเอียดค่าเดิม / ค่าใหม่
                    </summary>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {log.oldValues ? (
                        <div>
                          <p className="font-semibold text-[#82747A]">ค่าเดิม</p>
                          <pre className="mt-1 overflow-x-auto rounded-lg bg-white p-2 text-[11px] text-[#382D32]">
                            {JSON.stringify(log.oldValues, null, 2)}
                          </pre>
                        </div>
                      ) : null}
                      {log.newValues ? (
                        <div>
                          <p className="font-semibold text-[#82747A]">ค่าใหม่</p>
                          <pre className="mt-1 overflow-x-auto rounded-lg bg-white p-2 text-[11px] text-[#382D32]">
                            {JSON.stringify(log.newValues, null, 2)}
                          </pre>
                        </div>
                      ) : null}
                    </div>
                  </details>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

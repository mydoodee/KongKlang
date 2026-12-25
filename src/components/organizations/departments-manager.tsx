"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, Plus } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { StateView } from "@/components/ui/state-view";
import type { DepartmentDTO } from "@/modules/organizations/organizations.service";

interface DepartmentsManagerProps {
  organizationId: string;
  departments: DepartmentDTO[];
  canManage: boolean;
}

export function DepartmentsManager({
  organizationId,
  departments,
  canManage,
}: DepartmentsManagerProps) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/v1/organizations/${organizationId}/departments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, code, description }),
        }
      );
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "สร้างแผนกไม่สำเร็จ",
        });
        return;
      }
      setName("");
      setCode("");
      setDescription("");
      setMessage({ type: "success", text: "สร้างแผนกใหม่เรียบร้อยแล้ว" });
      router.refresh();
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(dept: DepartmentDTO) {
    setBusyId(dept.id);
    setMessage(null);
    try {
      const nextStatus = dept.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
      const res = await fetch(
        `/api/v1/organizations/${organizationId}/departments/${dept.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setMessage({
          type: "danger",
          text: json.error?.message ?? "เปลี่ยนสถานะแผนกไม่สำเร็จ",
        });
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {message ? <Alert variant={message.type}>{message.text}</Alert> : null}

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              เพิ่มแผนกใหม่
            </CardTitle>
            <CardDescription>
              ใช้จัดหมวดหมู่สมาชิกและกองทุนแยกตามแผนกในองค์กร
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="dept-name">ชื่อแผนก</Label>
                  <Input
                    id="dept-name"
                    placeholder="เช่น ฝ่ายการตลาด, ฝ่ายบัญชี"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="dept-code">รหัสแผนก</Label>
                  <Input
                    id="dept-code"
                    placeholder="เช่น MKT, FIN, ENG"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    required
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="dept-desc">รายละเอียด (ไม่บังคับ)</Label>
                <Input
                  id="dept-desc"
                  placeholder="รายละเอียดสั้น ๆ ของแผนก"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <Button type="submit" size="lg" loading={submitting}>
                {submitting ? "กำลังสร้างแผนก..." : "เพิ่มแผนก"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {departments.length === 0 ? (
        <StateView
          kind="empty"
          title="ยังไม่มีแผนกในองค์กรนี้"
          description="เพิ่มแผนกเพื่อแยกกองทุนและสมาชิกตามฝ่ายงานได้อย่างเป็นระบบ"
        />
      ) : (
        <div className="grid gap-3">
          {departments.map((dept) => (
            <Card key={dept.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FBE8EF] text-[#D96C91]">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-[#382D32]">
                        {dept.name}
                      </h3>
                      <Badge variant="primary">{dept.code}</Badge>
                      <Badge
                        variant={
                          dept.status === "ACTIVE" ? "success" : "neutral"
                        }
                      >
                        {dept.status === "ACTIVE" ? "เปิดใช้งาน" : "เก็บถาวร"}
                      </Badge>
                    </div>
                    {dept.description ? (
                      <p className="mt-1 text-sm text-[#82747A]">
                        {dept.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                {canManage ? (
                  <Button
                    variant="outline"
                    size="md"
                    loading={busyId === dept.id}
                    onClick={() => toggleStatus(dept)}
                  >
                    {dept.status === "ACTIVE" ? "เก็บถาวร" : "เปิดใช้งานอีกครั้ง"}
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

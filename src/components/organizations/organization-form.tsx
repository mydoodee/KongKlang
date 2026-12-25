"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { OrganizationDetailDTO } from "@/modules/organizations/organizations.service";

interface OrganizationFormProps {
  mode: "create" | "edit";
  defaultType?: "PERSONAL_GROUP" | "ACTIVITY_GROUP" | "ORGANIZATION";
  organization?: OrganizationDetailDTO;
}

export function OrganizationForm({
  mode,
  defaultType = "PERSONAL_GROUP",
  organization,
}: OrganizationFormProps) {
  const router = useRouter();
  const [name, setName] = React.useState(organization?.name ?? "");
  const [type, setType] = React.useState<
    "PERSONAL_GROUP" | "ACTIVITY_GROUP" | "ORGANIZATION"
  >(organization?.type ?? defaultType);
  const [description, setDescription] = React.useState(
    organization?.description ?? ""
  );
  const [status, setStatus] = React.useState<"ACTIVE" | "ARCHIVED">(
    organization?.status ?? "ACTIVE"
  );
  const [submitting, setSubmitting] = React.useState(false);
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);

    try {
      const endpoint =
        mode === "create"
          ? "/api/v1/organizations"
          : `/api/v1/organizations/${organization?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const payload =
        mode === "create"
          ? { name, type, description }
          : { name, type, description, status };

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        data?: { organization: { id: string; type: string } };
        error?: { message?: string };
      };
      if (!res.ok) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "ไม่สามารถบันทึกข้อมูลได้",
        });
        return;
      }

      if (mode === "create" && json.data?.organization) {
        const created = json.data.organization;
        router.push(
          created.type === "ORGANIZATION"
            ? `/organizations/${created.id}/overview`
            : `/groups/${created.id}`
        );
        router.refresh();
        return;
      }

      setMessage({ type: "success", text: "บันทึกการเปลี่ยนแปลงเรียบร้อยแล้ว" });
      router.refresh();
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {message ? <Alert variant={message.type}>{message.text}</Alert> : null}

      <div>
        <Label htmlFor="org-name">ชื่อกลุ่มหรือองค์กร</Label>
        <Input
          id="org-name"
          placeholder="เช่น เที่ยวเชียงคาน, ครอบครัวบ้านสวน, บริษัท เติบโต จำกัด"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>

      <div>
        <Label htmlFor="org-type">ประเภทพื้นที่ทำงาน</Label>
        <Select
          id="org-type"
          value={type}
          onChange={(e) =>
            setType(
              e.target.value as
                | "PERSONAL_GROUP"
                | "ACTIVITY_GROUP"
                | "ORGANIZATION"
            )
          }
        >
          <option value="PERSONAL_GROUP">กลุ่มส่วนตัว / เพื่อน / ครอบครัว</option>
          <option value="ACTIVITY_GROUP">กลุ่มกิจกรรม / ทริปท่องเที่ยว</option>
          <option value="ORGANIZATION">องค์กร / บริษัท (รองรับแผนก)</option>
        </Select>
      </div>

      <div>
        <Label htmlFor="org-description">รายละเอียด (ไม่บังคับ)</Label>
        <Textarea
          id="org-description"
          placeholder="อธิบายวัตถุประสงค์ของกลุ่มหรือองค์กรสั้น ๆ"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      {mode === "edit" && organization?.permissions.canArchiveOrg ? (
        <div>
          <Label htmlFor="org-status">สถานะ</Label>
          <Select
            id="org-status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as "ACTIVE" | "ARCHIVED")
            }
          >
            <option value="ACTIVE">เปิดใช้งาน (Active)</option>
            <option value="ARCHIVED">เก็บถาวร (Archived)</option>
          </Select>
        </div>
      ) : null}

      <Button type="submit" size="lg" fullWidth loading={submitting}>
        {submitting
          ? "กำลังบันทึก..."
          : mode === "create"
            ? "สร้างกลุ่ม / องค์กร"
            : "บันทึกการตั้งค่า"}
      </Button>
    </form>
  );
}

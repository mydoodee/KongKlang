"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2, UserPlus } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { FundMemberDTO } from "@/modules/funds/funds.service";
import type { OrgMemberDTO } from "@/modules/memberships/membership.service";
import {
  FUND_ASSIGNABLE_ROLES,
  getRoleThaiLabel,
  type RoleCode,
} from "@/modules/memberships/rbac.constants";

interface FundMembersManagerProps {
  fundId: string;
  fundMembers: FundMemberDTO[];
  orgMembers: OrgMemberDTO[];
  canManage: boolean;
}

export function FundMembersManager({
  fundId,
  fundMembers,
  orgMembers,
  canManage,
}: FundMembersManagerProps) {
  const router = useRouter();
  const existingUserIds = new Set(fundMembers.map((m) => m.userId));
  const availableOrgMembers = orgMembers.filter(
    (m) => !existingUserIds.has(m.userId)
  );

  const [selectedUserId, setSelectedUserId] = React.useState(
    availableOrgMembers[0]?.userId ?? ""
  );
  const effectiveUserId = availableOrgMembers.some(
    (m) => m.userId === selectedUserId
  )
    ? selectedUserId
    : (availableOrgMembers[0]?.userId ?? "");
  const [selectedRole, setSelectedRole] = React.useState<RoleCode>("MEMBER");
  const [submitting, setSubmitting] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveUserId) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/funds/${fundId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: effectiveUserId,
          roleCode: selectedRole,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "เพิ่มสมาชิกกองทุนไม่สำเร็จ",
        });
        return;
      }
      setMessage({ type: "success", text: "เพิ่มสมาชิกเข้ากองทุนเรียบร้อยแล้ว" });
      setSelectedUserId("");
      router.refresh();
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleChangeRole(userId: string, roleCode: RoleCode) {
    setBusyId(userId);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/funds/${fundId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, roleCode }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setMessage({
          type: "danger",
          text: json.error?.message ?? "เปลี่ยนบทบาทไม่สำเร็จ",
        });
        return;
      }
      setMessage({ type: "success", text: "อัปเดตบทบาทในกองทุนเรียบร้อยแล้ว" });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(memberId: string) {
    setBusyId(memberId);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/funds/${fundId}/members/${memberId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setMessage({
          type: "danger",
          text: json.error?.message ?? "นำสมาชิกออกจากกองทุนไม่สำเร็จ",
        });
        return;
      }
      setMessage({ type: "success", text: "นำสมาชิกออกจากกองทุนเรียบร้อยแล้ว" });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {message ? <Alert variant={message.type}>{message.text}</Alert> : null}

      {canManage && availableOrgMembers.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              เพิ่มสมาชิกเข้ากองทุน
            </CardTitle>
            <CardDescription>
              เลือกสมาชิกจากกลุ่มหรือองค์กรเดียวกันและกำหนดบทบาทเฉพาะกองทุนนี้
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddMember} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="fund-member-user">เลือกสมาชิก</Label>
                  <Select
                    id="fund-member-user"
                    value={effectiveUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    required
                  >
                    {availableOrgMembers.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.displayName} ({m.email})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="fund-member-role">บทบาทในกองทุน</Label>
                  <Select
                    id="fund-member-role"
                    value={selectedRole}
                    onChange={(e) =>
                      setSelectedRole(e.target.value as RoleCode)
                    }
                  >
                    {FUND_ASSIGNABLE_ROLES.map((code) => (
                      <option key={code} value={code}>
                        {getRoleThaiLabel(code)}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <Button type="submit" size="lg" loading={submitting}>
                เพิ่มเข้ากองทุน
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            สมาชิกในกองทุน ({fundMembers.length} คน)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {fundMembers.map((member) => (
            <div
              key={member.id}
              className="flex flex-col gap-3 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-[#382D32]">
                    {member.displayName}
                  </p>
                  {!canManage ? (
                    <Badge variant="primary">{member.roleLabel}</Badge>
                  ) : null}
                </div>
                <p className="truncate text-xs text-[#82747A]">{member.email}</p>
              </div>

              {canManage ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    aria-label={`บทบาทกองทุนของ ${member.displayName}`}
                    value={member.roleCode}
                    disabled={busyId === member.userId}
                    onChange={(e) =>
                      handleChangeRole(
                        member.userId,
                        e.target.value as RoleCode
                      )
                    }
                    className="min-h-11 w-44 text-sm"
                  >
                    {FUND_ASSIGNABLE_ROLES.map((code) => (
                      <option key={code} value={code}>
                        {getRoleThaiLabel(code)}
                      </option>
                    ))}
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`นำ ${member.displayName} ออกจากกองทุน`}
                    disabled={busyId === member.id}
                    onClick={() => handleRemove(member.id)}
                    className="text-[#C65C64] hover:bg-[#C65C64]/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

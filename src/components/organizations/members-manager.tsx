"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Link2, Trash2, UserPlus } from "lucide-react";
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
import { Select } from "@/components/ui/select";
import type {
  InvitationDTO,
  OrgMemberDTO,
} from "@/modules/memberships/membership.service";
import {
  getRoleThaiLabel,
  ORG_ASSIGNABLE_ROLES,
  type RoleCode,
} from "@/modules/memberships/rbac.constants";

interface MembersManagerProps {
  organizationId: string;
  members: OrgMemberDTO[];
  invitations: InvitationDTO[];
  currentUserId: string;
  canInvite: boolean;
  canManage: boolean;
}

export function MembersManager({
  organizationId,
  members,
  invitations,
  currentUserId,
  canInvite,
  canManage,
}: MembersManagerProps) {
  const router = useRouter();
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<RoleCode>("MEMBER");
  const [creatingInvite, setCreatingInvite] = React.useState(false);
  const [createdInvite, setCreatedInvite] = React.useState<{
    inviteCode: string;
    inviteUrl: string;
    emailSent: boolean;
  } | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<{
    type: "success" | "danger";
    text: string;
  } | null>(null);

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  }

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    setCreatingInvite(true);
    setMessage(null);
    setCreatedInvite(null);
    try {
      const res = await fetch(
        `/api/v1/organizations/${organizationId}/invitations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: inviteEmail,
            roleCode: inviteRole,
          }),
        }
      );
      const json = (await res.json()) as {
        data?: {
          invitation: InvitationDTO;
          inviteUrl: string;
          emailSent: boolean;
        };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        setMessage({
          type: "danger",
          text: json.error?.message ?? "สร้างคำเชิญไม่สำเร็จ",
        });
        return;
      }
      setCreatedInvite({
        inviteCode: json.data.invitation.inviteCode,
        inviteUrl: json.data.inviteUrl,
        emailSent: json.data.emailSent,
      });
      setInviteEmail("");
      router.refresh();
    } catch {
      setMessage({ type: "danger", text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleRevokeInvite(invitationId: string) {
    setBusyId(invitationId);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/v1/organizations/${organizationId}/invitations/${invitationId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setMessage({
          type: "danger",
          text: json.error?.message ?? "ยกเลิกคำเชิญไม่สำเร็จ",
        });
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(memberId: string, roleCode: RoleCode) {
    setBusyId(memberId);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/v1/organizations/${organizationId}/members/${memberId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ roleCode }),
        }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setMessage({
          type: "danger",
          text: json.error?.message ?? "เปลี่ยนบทบาทไม่สำเร็จ",
        });
        return;
      }
      setMessage({ type: "success", text: "อัปเดตบทบาทสมาชิกเรียบร้อยแล้ว" });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveMember(memberId: string) {
    setBusyId(memberId);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/v1/organizations/${organizationId}/members/${memberId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setMessage({
          type: "danger",
          text: json.error?.message ?? "นำสมาชิกออกไม่สำเร็จ",
        });
        return;
      }
      setMessage({ type: "success", text: "นำสมาชิกออกจากกลุ่มเรียบร้อยแล้ว" });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {message ? <Alert variant={message.type}>{message.text}</Alert> : null}

      {canInvite ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-[#D96C91]" aria-hidden="true" />
              เชิญสมาชิกใหม่
            </CardTitle>
            <CardDescription>
              สร้างลิงก์หรือรหัสเชิญ (หากระบุอีเมล ระบบจะส่งอีเมลเชิญให้โดยอัตโนมัติ)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleCreateInvite} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="invite-email">อีเมลผู้ถูกเชิญ (ไม่บังคับ)</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    placeholder="เว้นว่างได้หากต้องการแชร์ลิงก์หรือรหัส"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="invite-role">บทบาทเริ่มต้น</Label>
                  <Select
                    id="invite-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as RoleCode)}
                  >
                    {ORG_ASSIGNABLE_ROLES.map((code) => (
                      <option key={code} value={code}>
                        {getRoleThaiLabel(code)}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <Button type="submit" size="lg" loading={creatingInvite}>
                <Link2 className="h-4 w-4" aria-hidden="true" />
                {creatingInvite ? "กำลังสร้างคำเชิญ..." : "สร้างคำเชิญ"}
              </Button>
            </form>

            {createdInvite ? (
              <Alert variant="success" title="สร้างคำเชิญเรียบร้อยแล้ว">
                <div className="mt-2 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-white px-3 py-1.5 font-mono text-sm font-bold text-[#382D32] border border-[#F0E4E8]">
                      {createdInvite.inviteCode}
                    </span>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() =>
                        copyText("code", createdInvite.inviteCode)
                      }
                    >
                      {copiedKey === "code" ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      คัดลอกรหัส
                    </Button>
                    <Button
                      variant="outline"
                      size="md"
                      onClick={() => copyText("url", createdInvite.inviteUrl)}
                    >
                      {copiedKey === "url" ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      คัดลอกลิงก์เชิญ
                    </Button>
                  </div>
                  <p className="break-all text-xs opacity-85">
                    {createdInvite.inviteUrl}
                  </p>
                  {createdInvite.emailSent ? (
                    <p className="text-xs font-medium">
                      ส่งอีเมลคำเชิญไปยังผู้รับเรียบร้อยแล้ว
                    </p>
                  ) : null}
                </div>
              </Alert>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            สมาชิกปัจจุบัน ({members.length} คน)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex flex-col gap-3 rounded-xl border border-[#F0E4E8] bg-[#FFF9FA] p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-[#382D32]">
                    {member.displayName}
                  </p>
                  {member.userId === currentUserId ? (
                    <Badge variant="primary">คุณ</Badge>
                  ) : null}
                  {!canManage ? (
                    <Badge variant="neutral">{member.roleLabel}</Badge>
                  ) : null}
                </div>
                <p className="truncate text-xs text-[#82747A]">{member.email}</p>
              </div>

              {canManage ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    aria-label={`บทบาทของ ${member.displayName}`}
                    value={member.roleCode}
                    disabled={busyId === member.id}
                    onChange={(e) =>
                      handleRoleChange(member.id, e.target.value as RoleCode)
                    }
                    className="min-h-11 w-44 text-sm"
                  >
                    {ORG_ASSIGNABLE_ROLES.map((code) => (
                      <option key={code} value={code}>
                        {getRoleThaiLabel(code)}
                      </option>
                    ))}
                  </Select>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`นำ ${member.displayName} ออก`}
                    disabled={busyId === member.id}
                    onClick={() => handleRemoveMember(member.id)}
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

      {invitations.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              ประวัติคำเชิญ ({invitations.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col gap-2 rounded-xl border border-[#F0E4E8] p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#382D32]">
                      {inv.inviteCode}
                    </span>
                    <Badge variant="primary">{inv.roleLabel}</Badge>
                    <Badge
                      variant={
                        inv.status === "PENDING"
                          ? "warning"
                          : inv.status === "ACCEPTED"
                            ? "success"
                            : "neutral"
                      }
                    >
                      {inv.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#82747A]">
                    {inv.email ? `สำหรับ: ${inv.email}` : "ลิงก์/รหัสเชิญทั่วไป"}
                  </p>
                </div>

                {canInvite && inv.status === "PENDING" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() =>
                        copyText(
                          `inv-url-${inv.id}`,
                          `${window.location.origin}/invite/${encodeURIComponent(inv.inviteCode)}`
                        )
                      }
                    >
                      {copiedKey === `inv-url-${inv.id}` ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      คัดลอกลิงก์
                    </Button>
                    <Button
                      variant="outline"
                      size="md"
                      loading={busyId === inv.id}
                      onClick={() => handleRevokeInvite(inv.id)}
                      className="text-[#C65C64]"
                    >
                      ยกเลิกคำเชิญ
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

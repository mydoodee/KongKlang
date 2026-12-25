import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, PiggyBank, Plus, Users } from "lucide-react";
import { JoinByCodeCard } from "@/components/organizations/join-by-code-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StateView } from "@/components/ui/state-view";
import { ORG_TYPE_LABELS } from "@/lib/formatters";
import { requirePageUser } from "@/modules/auth/auth.guard";
import { createOrganizationsService } from "@/modules/organizations/organizations.service";

export const metadata: Metadata = {
  title: "กลุ่มและองค์กร",
};

export const dynamic = "force-dynamic";

export default async function GroupsListPage() {
  const user = await requirePageUser();
  const orgs = await createOrganizationsService().listUserOrganizations(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#382D32]">กลุ่มและองค์กร</h1>
          <p className="mt-1 text-sm text-[#82747A]">
            พื้นที่ทำงานทั้งหมดที่คุณเป็นสมาชิก (ข้อมูลแยกอิสระต่อกลุ่ม/องค์กร)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/groups/new">
            <Button size="md">
              <Plus className="h-4 w-4" aria-hidden="true" />
              สร้างกลุ่ม
            </Button>
          </Link>
          <Link href="/organizations/new">
            <Button variant="secondary" size="md">
              <Building2 className="h-4 w-4" aria-hidden="true" />
              สร้างองค์กร
            </Button>
          </Link>
        </div>
      </div>

      {orgs.length === 0 ? (
        <StateView
          kind="empty"
          title="คุณยังไม่ได้อยู่ในกลุ่มหรือองค์กรใด"
          description="สร้างกลุ่มส่วนตัว กลุ่มทริป องค์กร หรือกรอกรหัสเชิญด้านล่างเพื่อเข้าร่วม"
          action={
            <Link href="/groups/new">
              <Button size="lg">สร้างกลุ่มแรก</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {orgs.map((org) => {
            const href =
              org.type === "ORGANIZATION"
                ? `/organizations/${org.id}/overview`
                : `/groups/${org.id}`;
            return (
              <Link key={org.id} href={href} className="block group">
                <Card className="h-full transition-colors group-hover:border-[#D96C91]/50">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base group-hover:text-[#D96C91]">
                        {org.name}
                      </CardTitle>
                      <div className="flex gap-1.5">
                        <Badge variant="primary">{org.myRoleLabel}</Badge>
                        {org.status === "ARCHIVED" ? (
                          <Badge variant="neutral">Archived</Badge>
                        ) : null}
                      </div>
                    </div>
                    <CardDescription>
                      {ORG_TYPE_LABELS[org.type] ?? org.type}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {org.description ? (
                      <p className="line-clamp-2 text-sm text-[#82747A]">
                        {org.description}
                      </p>
                    ) : null}
                    <div className="flex items-center justify-between border-t border-[#F0E4E8] pt-3 text-xs text-[#82747A]">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          {org.memberCount} คน
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <PiggyBank
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          {org.fundCount} กองทุน
                        </span>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 text-[#D96C91]"
                        aria-hidden="true"
                      />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      <JoinByCodeCard />
    </div>
  );
}

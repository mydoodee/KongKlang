export interface SubNavItem {
  href: string;
  label: string;
}

export function getFundNavItems(
  fundId: string,
  canViewAudit = false
): SubNavItem[] {
  const items: SubNavItem[] = [
    { href: `/funds/${fundId}/overview`, label: "ภาพรวม" },
    { href: `/funds/${fundId}/income`, label: "เงินเข้า" },
    { href: `/funds/${fundId}/expenses`, label: "เงินออก" },
    { href: `/funds/${fundId}/settlements`, label: "หารยอด" },
    { href: `/funds/${fundId}/reports`, label: "สรุปยอด" },
    { href: `/funds/${fundId}/members`, label: "สมาชิก" },
    { href: `/funds/${fundId}/settings`, label: "ตั้งค่า" },
  ];
  if (canViewAudit) {
    items.push({ href: `/funds/${fundId}/audit`, label: "Audit Log" });
  }
  return items;
}

export function getOrgNavItems(
  organizationId: string,
  canViewAudit = false
): SubNavItem[] {
  const items: SubNavItem[] = [
    { href: `/organizations/${organizationId}/overview`, label: "ภาพรวม" },
    { href: `/organizations/${organizationId}/departments`, label: "แผนก" },
    { href: `/organizations/${organizationId}/members`, label: "สมาชิก" },
    { href: `/organizations/${organizationId}/settings`, label: "ตั้งค่า" },
  ];
  if (canViewAudit) {
    items.push({
      href: `/organizations/${organizationId}/audit`,
      label: "Audit Log",
    });
  }
  return items;
}

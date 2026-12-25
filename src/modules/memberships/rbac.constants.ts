export const ROLE_CODES = {
  PLATFORM_ADMIN: "PLATFORM_ADMIN",
  ORG_OWNER: "ORG_OWNER",
  ORG_ADMIN: "ORG_ADMIN",
  FUND_OWNER: "FUND_OWNER",
  FUND_MANAGER: "FUND_MANAGER",
  APPROVER: "APPROVER",
  AUDITOR: "AUDITOR",
  MEMBER: "MEMBER",
  VIEWER: "VIEWER",
} as const;

export type RoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

export const ORG_ASSIGNABLE_ROLES: readonly RoleCode[] = [
  ROLE_CODES.ORG_OWNER,
  ROLE_CODES.ORG_ADMIN,
  ROLE_CODES.AUDITOR,
  ROLE_CODES.MEMBER,
  ROLE_CODES.VIEWER,
] as const;

export const FUND_ASSIGNABLE_ROLES: readonly RoleCode[] = [
  ROLE_CODES.FUND_OWNER,
  ROLE_CODES.FUND_MANAGER,
  ROLE_CODES.APPROVER,
  ROLE_CODES.AUDITOR,
  ROLE_CODES.MEMBER,
  ROLE_CODES.VIEWER,
] as const;

export const PERMISSIONS = {
  // Organization & Group
  ORG_VIEW: "org.view",
  ORG_UPDATE: "org.update",
  ORG_ARCHIVE: "org.archive",
  DEPARTMENT_MANAGE: "department.manage",
  // Membership & Invitations
  MEMBER_VIEW: "member.view",
  MEMBER_INVITE: "member.invite",
  MEMBER_MANAGE: "member.manage",
  // Funds
  FUND_VIEW: "fund.view",
  FUND_CREATE: "fund.create",
  FUND_UPDATE: "fund.update",
  FUND_POLICY_UPDATE: "fund.policy.update",
  FUND_STATUS_UPDATE: "fund.status.update",
  FUND_MEMBER_MANAGE: "fund.member.manage",
  // Financial & Approval (Reserved for Phase 2–4, modeled in RBAC Matrix now)
  CONTRIBUTION_RECORD: "contribution.record",
  EXPENSE_RECORD: "expense.record",
  APPROVAL_DECIDE: "approval.decide",
  REPORT_VIEW: "report.view",
  AUDIT_VIEW: "audit.view",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface SystemRoleDefinition {
  code: RoleCode;
  name: string;
  thaiLabel: string;
  scope: "PLATFORM" | "ORGANIZATION" | "FUND" | "SHARED";
  description: string;
  permissions: readonly PermissionCode[];
}

export const SYSTEM_PERMISSIONS: ReadonlyArray<{
  code: PermissionCode;
  name: string;
  module: string;
  description: string;
}> = [
  { code: PERMISSIONS.ORG_VIEW, name: "View organization", module: "organizations", description: "ดูข้อมูลกลุ่มหรือองค์กร" },
  { code: PERMISSIONS.ORG_UPDATE, name: "Update organization", module: "organizations", description: "แก้ไขชื่อ รายละเอียด และตั้งค่ากลุ่ม/องค์กร" },
  { code: PERMISSIONS.ORG_ARCHIVE, name: "Archive organization", module: "organizations", description: "เปลี่ยนสถานะกลุ่ม/องค์กรเป็น Archived" },
  { code: PERMISSIONS.DEPARTMENT_MANAGE, name: "Manage departments", module: "organizations", description: "สร้างและแก้ไขแผนกภายในองค์กร" },
  { code: PERMISSIONS.MEMBER_VIEW, name: "View members", module: "memberships", description: "ดูรายชื่อสมาชิกและคำเชิญ" },
  { code: PERMISSIONS.MEMBER_INVITE, name: "Invite members", module: "memberships", description: "สร้างและยกเลิกคำเชิญเข้ากลุ่ม/องค์กร" },
  { code: PERMISSIONS.MEMBER_MANAGE, name: "Manage members", module: "memberships", description: "เปลี่ยนบทบาทหรือนำสมาชิกออกจากกลุ่ม/องค์กร" },
  { code: PERMISSIONS.FUND_VIEW, name: "View fund", module: "funds", description: "ดูข้อมูลกองทุนและสรุปภาพรวม" },
  { code: PERMISSIONS.FUND_CREATE, name: "Create fund", module: "funds", description: "สร้างกองทุนใหม่ภายใต้กลุ่ม/องค์กร" },
  { code: PERMISSIONS.FUND_UPDATE, name: "Update fund", module: "funds", description: "แก้ไขรายละเอียดของกองทุน" },
  { code: PERMISSIONS.FUND_POLICY_UPDATE, name: "Update fund policy", module: "funds", description: "ตั้งค่านโยบายและวงเงินอนุมัติของกองทุน" },
  { code: PERMISSIONS.FUND_STATUS_UPDATE, name: "Update fund status", module: "funds", description: "เปลี่ยนสถานะกองทุน (Active/Frozen/Closed/Archived)" },
  { code: PERMISSIONS.FUND_MEMBER_MANAGE, name: "Manage fund members", module: "funds", description: "เพิ่ม เปลี่ยนบทบาท หรือนำสมาชิกออกจากกองทุน" },
  { code: PERMISSIONS.CONTRIBUTION_RECORD, name: "Record contributions", module: "contributions", description: "บันทึกและยืนยันรายการเงินเข้า (Phase 2)" },
  { code: PERMISSIONS.EXPENSE_RECORD, name: "Record expenses", module: "expenses", description: "บันทึกรายจ่ายจากกองทุน (Phase 2)" },
  { code: PERMISSIONS.APPROVAL_DECIDE, name: "Approve or reject expenses", module: "approvals", description: "อนุมัติหรือปฏิเสธคำขอรายจ่าย (Phase 3)" },
  { code: PERMISSIONS.REPORT_VIEW, name: "View reports", module: "reports", description: "ดูรายงานสรุปกองทุน (Phase 4)" },
  { code: PERMISSIONS.AUDIT_VIEW, name: "View audit logs", module: "audit", description: "ตรวจสอบประวัติการกระทำในระบบ" },
];

export const SYSTEM_ROLES: readonly SystemRoleDefinition[] = [
  {
    code: ROLE_CODES.PLATFORM_ADMIN,
    name: "Platform Admin",
    thaiLabel: "ผู้ดูแลแพลตฟอร์ม",
    scope: "PLATFORM",
    description: "ผู้ดูแลระบบระดับแพลตฟอร์ม",
    permissions: Object.values(PERMISSIONS),
  },
  {
    code: ROLE_CODES.ORG_OWNER,
    name: "Organization Owner",
    thaiLabel: "เจ้าของกลุ่ม/องค์กร",
    scope: "ORGANIZATION",
    description: "เจ้าของกลุ่มหรือองค์กร มีสิทธิ์สูงสุดภายในองค์กร",
    permissions: [
      PERMISSIONS.ORG_VIEW,
      PERMISSIONS.ORG_UPDATE,
      PERMISSIONS.ORG_ARCHIVE,
      PERMISSIONS.DEPARTMENT_MANAGE,
      PERMISSIONS.MEMBER_VIEW,
      PERMISSIONS.MEMBER_INVITE,
      PERMISSIONS.MEMBER_MANAGE,
      PERMISSIONS.FUND_VIEW,
      PERMISSIONS.FUND_CREATE,
      PERMISSIONS.FUND_UPDATE,
      PERMISSIONS.FUND_POLICY_UPDATE,
      PERMISSIONS.FUND_STATUS_UPDATE,
      PERMISSIONS.FUND_MEMBER_MANAGE,
      PERMISSIONS.REPORT_VIEW,
      PERMISSIONS.AUDIT_VIEW,
    ],
  },
  {
    code: ROLE_CODES.ORG_ADMIN,
    name: "Organization Admin",
    thaiLabel: "ผู้ดูแลกลุ่ม/องค์กร",
    scope: "ORGANIZATION",
    description: "ผู้ดูแลกลุ่มหรือองค์กร จัดการสมาชิก แผนก และกองทุนได้",
    permissions: [
      PERMISSIONS.ORG_VIEW,
      PERMISSIONS.ORG_UPDATE,
      PERMISSIONS.DEPARTMENT_MANAGE,
      PERMISSIONS.MEMBER_VIEW,
      PERMISSIONS.MEMBER_INVITE,
      PERMISSIONS.MEMBER_MANAGE,
      PERMISSIONS.FUND_VIEW,
      PERMISSIONS.FUND_CREATE,
      PERMISSIONS.FUND_UPDATE,
      PERMISSIONS.FUND_POLICY_UPDATE,
      PERMISSIONS.FUND_MEMBER_MANAGE,
      PERMISSIONS.REPORT_VIEW,
      PERMISSIONS.AUDIT_VIEW,
    ],
  },
  {
    code: ROLE_CODES.FUND_OWNER,
    name: "Fund Owner",
    thaiLabel: "เจ้าของกองทุน",
    scope: "FUND",
    description: "เจ้าของกองทุน มีสิทธิ์จัดการกองทุน นโยบาย สมาชิก และสถานะกองทุน",
    permissions: [
      PERMISSIONS.FUND_VIEW,
      PERMISSIONS.FUND_UPDATE,
      PERMISSIONS.FUND_POLICY_UPDATE,
      PERMISSIONS.FUND_STATUS_UPDATE,
      PERMISSIONS.FUND_MEMBER_MANAGE,
      PERMISSIONS.CONTRIBUTION_RECORD,
      PERMISSIONS.EXPENSE_RECORD,
      PERMISSIONS.APPROVAL_DECIDE,
      PERMISSIONS.REPORT_VIEW,
      PERMISSIONS.AUDIT_VIEW,
    ],
  },
  {
    code: ROLE_CODES.FUND_MANAGER,
    name: "Fund Manager",
    thaiLabel: "ผู้จัดการกองทุน",
    scope: "FUND",
    description: "ผู้จัดการกองทุน ดูแลการรับ–จ่ายเงินและสมาชิกกองทุน",
    permissions: [
      PERMISSIONS.FUND_VIEW,
      PERMISSIONS.FUND_UPDATE,
      PERMISSIONS.FUND_MEMBER_MANAGE,
      PERMISSIONS.CONTRIBUTION_RECORD,
      PERMISSIONS.EXPENSE_RECORD,
      PERMISSIONS.REPORT_VIEW,
    ],
  },
  {
    code: ROLE_CODES.APPROVER,
    name: "Approver",
    thaiLabel: "ผู้อนุมัติ",
    scope: "FUND",
    description: "ผู้อนุมัติคำขอใช้จ่ายตามนโยบายกองทุน",
    permissions: [
      PERMISSIONS.FUND_VIEW,
      PERMISSIONS.APPROVAL_DECIDE,
      PERMISSIONS.REPORT_VIEW,
    ],
  },
  {
    code: ROLE_CODES.AUDITOR,
    name: "Auditor",
    thaiLabel: "ผู้ตรวจสอบ",
    scope: "SHARED",
    description: "ผู้ตรวจสอบ ดูข้อมูล รายงาน และ Audit Log ได้อย่างเดียว",
    permissions: [
      PERMISSIONS.ORG_VIEW,
      PERMISSIONS.MEMBER_VIEW,
      PERMISSIONS.FUND_VIEW,
      PERMISSIONS.REPORT_VIEW,
      PERMISSIONS.AUDIT_VIEW,
    ],
  },
  {
    code: ROLE_CODES.MEMBER,
    name: "Member",
    thaiLabel: "สมาชิก",
    scope: "SHARED",
    description: "สมาชิกทั่วไป ดูข้อมูลกองทุนและมีส่วนร่วมในกิจกรรมได้",
    permissions: [
      PERMISSIONS.ORG_VIEW,
      PERMISSIONS.MEMBER_VIEW,
      PERMISSIONS.FUND_VIEW,
      PERMISSIONS.REPORT_VIEW,
    ],
  },
  {
    code: ROLE_CODES.VIEWER,
    name: "Viewer",
    thaiLabel: "ผู้ดูอย่างเดียว",
    scope: "SHARED",
    description: "ผู้ดูอย่างเดียว ไม่สามารถแก้ไขข้อมูลหรือจัดการสมาชิก",
    permissions: [PERMISSIONS.ORG_VIEW, PERMISSIONS.FUND_VIEW],
  },
] as const;

export function roleHasPermission(
  roleCode: RoleCode,
  permission: PermissionCode
): boolean {
  const def = SYSTEM_ROLES.find((r) => r.code === roleCode);
  return def ? def.permissions.includes(permission) : false;
}

export function getRoleThaiLabel(roleCode: string): string {
  const def = SYSTEM_ROLES.find((r) => r.code === roleCode);
  return def?.thaiLabel ?? roleCode;
}

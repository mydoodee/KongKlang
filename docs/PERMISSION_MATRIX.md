# KongKlang — Permission Matrix (RBAC)

> **อ้างอิง SSOT:** [KongKlang_SPEC.md](../KongKlang_SPEC.md) (Section 4.4)  
> **Source Code:** [rbac.constants.ts](../src/modules/memberships/rbac.constants.ts) · [permission.service.ts](../src/modules/memberships/permission.service.ts)

---

## 1. บทบาทระบบทั้งหมด (9 System Roles)

| Role Code | ชื่อภาษาไทย | Scope | คำอธิบาย |
|---|---|---|---|
| `PLATFORM_ADMIN` | ผู้ดูแลแพลตฟอร์ม | `PLATFORM` | สิทธิ์ระดับแพลตฟอร์ม |
| `ORG_OWNER` | เจ้าของกลุ่ม/องค์กร | `ORGANIZATION` | สิทธิ์สูงสุดภายในกลุ่มหรือองค์กร (ต้องมีอย่างน้อย 1 คนเสมอ) |
| `ORG_ADMIN` | ผู้ดูแลกลุ่ม/องค์กร | `ORGANIZATION` | จัดการองค์กร แผนก สมาชิก และกองทุน (ยกเว้น Archive องค์กรและมอบสิทธิ์ Owner) |
| `FUND_OWNER` | เจ้าของกองทุน | `FUND` | จัดการกองทุน นโยบาย สมาชิก สถานะกองทุน และอนุมัติรายการ (ต้องมีอย่างน้อย 1 คนต่อกองทุน) |
| `FUND_MANAGER` | ผู้จัดการกองทุน | `FUND` | แก้ไขข้อมูลกองทุน จัดการสมาชิกกองทุน และบันทึกรายการรับ–จ่าย |
| `APPROVER` | ผู้อนุมัติ | `FUND` | ดูข้อมูลกองทุน รายงาน และอนุมัติ/ปฏิเสธคำขอรายจ่าย (Phase 3) |
| `AUDITOR` | ผู้ตรวจสอบ | `SHARED` (Org / Fund) | ดูข้อมูล รายงาน และ Audit Log อย่างเดียว (Read-only) |
| `MEMBER` | สมาชิก | `SHARED` (Org / Fund) | ดูข้อมูลกลุ่ม/กองทุน รายชื่อสมาชิก และรายงาน |
| `VIEWER` | ผู้ดูอย่างเดียว | `SHARED` (Org / Fund) | ดูภาพรวมกลุ่มและกองทุนเท่านั้น |

---

## 2. ตารางสิทธิ์ (Permission Matrix)

| Permission Code | `ORG_OWNER` | `ORG_ADMIN` | `FUND_OWNER` | `FUND_MANAGER` | `APPROVER` | `AUDITOR` | `MEMBER` | `VIEWER` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `org.view` | ✅ | ✅ | — | — | — | ✅ | ✅ | ✅ |
| `org.update` | ✅ | ✅ | — | — | — | ❌ | ❌ | ❌ |
| `org.archive` | ✅ | ❌ | — | — | — | ❌ | ❌ | ❌ |
| `department.manage` | ✅ | ✅ | — | — | — | ❌ | ❌ | ❌ |
| `member.view` | ✅ | ✅ | — | — | — | ✅ | ✅ | ❌ |
| `member.invite` | ✅ | ✅ | — | — | — | ❌ | ❌ | ❌ |
| `member.manage` | ✅ | ✅ | — | — | — | ❌ | ❌ | ❌ |
| `fund.view` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `fund.create` | ✅ | ✅ | — | — | — | ❌ | ❌ | ❌ |
| `fund.update` | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `fund.policy.update` | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `fund.status.update` | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| `fund.member.manage` | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `contribution.record` *(P2)* | — | — | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `expense.record` *(P2)* | — | — | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| `approval.decide` *(P3)* | — | — | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| `report.view` *(P4)* | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| `audit.view` | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ |

---

## 3. กฎการตรวจสิทธิ์ฝั่ง Server (Security Rules)

1. **Zero Client Trust:** ห้ามรับหรือเชื่อค่า Role, `organizationId`, หรือ `fundId` จาก Client โดยไม่ตรวจกับ Database ฝั่ง Server
2. **Strict Tenant Isolation:** การเข้าถึงระดับกองทุน (`assertFundPermission`) จะตรวจก่อนเสมอว่าผู้ใช้เป็น `ACTIVE` member ของ `fund.organizationId` เดียวกันหรือไม่ หากอยู่คนละองค์กรจะปฏิเสธด้วย `403 Forbidden` ทันที
3. **Per-Fund Role Override:** สมาชิก 1 คนสามารถเป็น `MEMBER` ในองค์กร แต่เป็น `FUND_MANAGER` ในกองทุน A และ `VIEWER` ในกองทุน B ได้
4. **Last Owner Protection:** ไม่อนุญาตให้ลดบทบาทหรือลบ `ORG_OWNER` คนสุดท้ายขององค์กร หรือ `FUND_OWNER` คนสุดท้ายของกองทุน

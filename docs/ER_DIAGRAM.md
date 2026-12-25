# KongKlang — Entity-Relationship Diagram (Phase 0 – Phase 1)

> **Database:** Neon PostgreSQL · **ORM:** Drizzle ORM  
> **Migrations:** `drizzle/0000_phase0_foundation.sql`, `drizzle/0001_phase1_group_fund.sql`

```mermaid
erDiagram
    users ||--|| user_profiles : "has profile"
    users ||--o{ auth_sessions : "has sessions"
    users ||--o{ auth_tokens : "has tokens"
    users ||--o{ audit_logs : "performs"
    users ||--o{ idempotency_keys : "submits"

    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "assigned to"

    users ||--o{ organizations : "creates"
    organizations ||--o{ departments : "contains"
    organizations ||--o{ organization_members : "has members"
    users ||--o{ organization_members : "belongs to"
    roles ||--o{ organization_members : "assigned role"
    departments ||--o{ organization_members : "optional dept"

    organizations ||--o{ invitations : "issues"
    funds ||--o{ invitations : "optional fund scope"
    roles ||--o{ invitations : "grants role"
    users ||--o{ invitations : "invites / accepts"

    organizations ||--o{ funds : "owns"
    departments ||--o{ funds : "optional dept"
    users ||--o{ funds : "owns / creates"
    funds ||--|| fund_policies : "configured by"
    funds ||--o{ fund_accounts : "chart of accounts"
    funds ||--o{ fund_members : "has fund members"
    users ||--o{ fund_members : "participates in"
    roles ||--o{ fund_members : "fund-scoped role"
```

## หมายเหตุการออกแบบข้อมูล (Section 5 & 6)
- Primary Key ทุกตารางใช้ `UUID` (`defaultRandom()`)
- วันที่เวลาทั้งหมดใช้ `TIMESTAMPTZ` (แสดงผลตาม Timezone ผู้ใช้ ค่าเริ่มต้น `Asia/Bangkok`)
- ฟิลด์จำนวนเงินใช้ `NUMERIC(18,2)` ห้ามใช้ Float/Double
- ตาราง `funds` **ไม่มีคอลัมน์ `balance`** ที่แก้ไขได้ตรง ๆ ยอดคงเหลือยืนยันจะคำนวณจาก Double-entry Ledger ใน Phase 2 (`transactions`, `journal_entries`, `journal_lines`)
- ตาราง `audit_logs` เป็น Append-only ห้ามแก้ไขหรือลบจากหน้าจอผู้ใช้

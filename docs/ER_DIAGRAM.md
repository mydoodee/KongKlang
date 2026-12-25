# KongKlang — Entity-Relationship Diagram (Phase 0 – Phase 2)

> **Database:** Neon PostgreSQL · **ORM:** Drizzle ORM  
> **Migrations:** `0000_phase0_foundation.sql`, `0001_phase1_group_fund.sql`, `0002_phase2_financial_core.sql`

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

    organizations ||--o{ invitations : "issues"
    funds ||--o{ invitations : "optional fund scope"

    organizations ||--o{ funds : "owns"
    funds ||--|| fund_policies : "configured by"
    funds ||--o{ fund_accounts : "chart of accounts"
    funds ||--o{ fund_members : "has fund members"
    funds ||--o{ expense_categories : "defines categories"

    funds ||--o{ transactions : "posts"
    transactions ||--|| journal_entries : "creates immutable journal"
    journal_entries ||--o{ journal_lines : "balanced debit/credit"
    fund_accounts ||--o{ journal_lines : "account line"

    funds ||--o{ contributions : "money in / transfer slips"
    transactions ||--o| contributions : "confirmed by"
    funds ||--o{ expenses : "money out"
    expense_categories ||--o{ expenses : "categorized by"
    transactions ||--o| expenses : "posted by"

    funds ||--o{ attachments : "private receipts/slips"
```

## กฎความถูกต้องทางการเงิน (Section 5 & 6)
- Primary Key ทุกตารางใช้ `UUID`, วันที่เวลาใช้ `TIMESTAMPTZ`, จำนวนเงินใช้ `NUMERIC(18,2)`
- ตาราง `funds` **ไม่มีคอลัมน์ `balance`** ที่แก้ไขได้ตรง ๆ ยอดคงเหลือคำนวณจาก `POSTED` `journal_lines` ของบัญชี `1000`
- ตาราง `journal_entries` และ `journal_lines` เป็น **Immutable** (ห้ามแก้ไขหรือ Soft Delete) การแก้ไขทำด้วย Reversal เท่านั้น
- ตาราง `attachments` ไม่เปิด Public URL เสิร์ฟเฉพาะผ่าน Authenticated API ที่ตรวจ Tenant Scope และสิทธิ์ `fund.view`

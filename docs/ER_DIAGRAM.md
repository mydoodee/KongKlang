# KongKlang — Entity-Relationship Diagram (Phase 0 – Phase 4 · 29 Tables)

> **Database:** Neon PostgreSQL · **ORM:** Drizzle ORM  
> **Migrations:** `0000_phase0_foundation.sql`, `0001_phase1_group_fund.sql`, `0002_phase2_financial_core.sql`, `0003_phase3_shared_expense_approval.sql`, `0004_phase4_reports_closing.sql`

```mermaid
erDiagram
    users ||--|| user_profiles : "has profile"
    users ||--o{ auth_sessions : "has sessions"
    users ||--o{ auth_tokens : "has tokens"
    users ||--o{ audit_logs : "performs"
    users ||--o{ idempotency_keys : "submits"
    users ||--o{ notifications : "receives"

    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "assigned to"

    organizations ||--o{ departments : "contains"
    organizations ||--o{ organization_members : "has members"
    organizations ||--o{ invitations : "issues"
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
    funds ||--o{ expenses : "money out / shared expense"
    expense_categories ||--o{ expenses : "categorized by"
    transactions ||--o| expenses : "posted by"

    expenses ||--o{ approvals : "multi-step approval trail"
    expenses ||--o{ expense_shares : "member split shares"
    funds ||--o{ settlements : "member-to-member reimbursements"
    funds ||--o{ attachments : "private receipts/slips"
    funds ||--o| fund_closings : "reconciled closing snapshot"
```

## กฎความถูกต้องทางการเงินและการปิดกองทุน (Sections 4.7–4.10, 5 & 6)
- ตาราง `funds` **ไม่มีคอลัมน์ `balance`** ยอดคงเหลือเงินกองกลางคำนวณจาก `POSTED` `journal_lines` ของบัญชี `1000` เท่านั้น
- ตาราง `expense_shares` และ `settlements` แยกยอดหนี้ระหว่างสมาชิกออกจากเงินกองกลาง (การโอนคืนระหว่างสมาชิกไม่ถูกลงเป็นรายรับกองกลาง)
- ตาราง `approvals` บังคับ Unique `(expense_id, approver_user_id)` ป้องกันอนุมัติซ้ำ และตรวจ Separation of Duties ฝั่ง Server
- ตาราง `fund_closings` บังคับ Unique `(fund_id)` เก็บ Snapshot ยอดบัญชี ยอดเงินจริง ส่วนต่างกระทบยอด และผู้ปิดกองทุนอย่างถาวร พร้อมล็อกการทำธุรกรรมใหม่ทันทีเมื่อสถานะเป็น `CLOSED`

# KongKlang (กองกลาง) — REST API Documentation (v1)

> **Base Path:** `/api/v1` (plus `/api/health`)  
> **Authentication:** `HttpOnly` Session Cookie (`kk_session`) หรือ `Authorization: Bearer <sessionToken>` (ออกแบบให้พร้อมต่อยอด Native Mobile App ใน Phase 5)  
> **Money Format:** ทุกจำนวนเงินส่งและรับเป็น String ทศนิยม 2 ตำแหน่ง (เช่น `"1500.00"`) คำนวณด้วย `BigInt` สตางค์และเก็บใน `NUMERIC(18,2)`  
> **Idempotency:** ส่ง Header `Idempotency-Key: <unique-key>` ในธุรกรรมการเงิน (`POST`) เพื่อป้องกันการส่งซ้ำ

---

## Standard Response Envelope

### Success
```json
{
  "data": { ... }
}
```

### Error
```json
{
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | RATE_LIMITED | INTERNAL_ERROR",
    "message": "คำอธิบายภาษาไทยสำหรับผู้ใช้",
    "requestId": "uuid"
  }
}
```

---

## 1. Health & Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | ตรวจสถานะระบบและการเชื่อมต่อ Neon PostgreSQL |
| `POST` | `/api/v1/auth/register` | Public | สมัครสมาชิก (รองรับ `inviteToken` สำหรับเข้ากลุ่มอัตโนมัติ) |
| `POST` | `/api/v1/auth/login` | Public | เข้าสู่ระบบ (รองรับ `inviteToken` สำหรับเข้ากลุ่มอัตโนมัติ) |
| `POST` | `/api/v1/auth/logout` | Session | ออกจากระบบและเพิกถอน Session ปัจจุบัน |
| `GET` | `/api/v1/auth/me` | Session | ดึงข้อมูลบัญชีผู้ใช้ปัจจุบัน |
| `POST` | `/api/v1/auth/verify-email` | Public | ยืนยันอีเมลด้วย Token |
| `POST` | `/api/v1/auth/resend-verification` | Session | ส่งลิงก์ยืนยันอีเมลซ้ำ |
| `POST` | `/api/v1/auth/forgot-password` | Public | ขอลิงก์รีเซ็ตรหัสผ่าน |
| `POST` | `/api/v1/auth/reset-password` | Public | ตั้งรหัสผ่านใหม่ด้วย Token |
| `PATCH` | `/api/v1/users/me` | Session | แก้ไขโปรไฟล์ (ชื่อ, เบอร์, ภาษา, Timezone) |

---

## 2. Organizations, Departments, Members & Invitations

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/organizations` | Authenticated | รายการกลุ่ม/องค์กรที่เป็นสมาชิก |
| `POST` | `/api/v1/organizations` | Authenticated | สร้างกลุ่มหรือองค์กรใหม่ |
| `GET` | `/api/v1/organizations/:orgId` | `org.view` | รายละเอียดองค์กรและแผนก |
| `PATCH` | `/api/v1/organizations/:orgId` | `org.update` | แก้ไขข้อมูลองค์กร |
| `GET` | `/api/v1/organizations/:orgId/departments` | `org.view` | รายการแผนก |
| `POST` | `/api/v1/organizations/:orgId/departments` | `department.manage` | สร้างแผนก |
| `PATCH` | `/api/v1/organizations/:orgId/departments/:deptId` | `department.manage` | แก้ไขแผนก |
| `GET` | `/api/v1/organizations/:orgId/members` | `member.view` | รายชื่อสมาชิกองค์กร |
| `PATCH` | `/api/v1/organizations/:orgId/members/:memberId` | `member.manage` | เปลี่ยนบทบาท/แผนกสมาชิก |
| `DELETE` | `/api/v1/organizations/:orgId/members/:memberId` | `member.manage` | นำสมาชิกออก (ป้องกันลบ Owner คนสุดท้าย) |
| `GET` | `/api/v1/organizations/:orgId/invitations` | `member.view` | ประวัติคำเชิญ |
| `POST` | `/api/v1/organizations/:orgId/invitations` | `member.invite` | สร้างคำเชิญ (ลิงก์ + รหัส `KK-XXXXXX` + อีเมลเสริม) |
| `DELETE` | `/api/v1/organizations/:orgId/invitations/:invId` | `member.invite` | ยกเลิกคำเชิญ |
| `POST` | `/api/v1/invitations/:codeOrToken/accept` | Authenticated | ตอบรับคำเชิญด้วย Token หรือรหัสเชิญ |

---

## 3. Funds & Financial Core

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/funds` | Authenticated | รายการกองทุนที่เข้าถึงได้พร้อมยอดยืนยันจาก Ledger |
| `POST` | `/api/v1/funds` | `fund.create` | สร้างกองทุน + Policy + Chart of Accounts อัตโนมัติ |
| `GET` | `/api/v1/funds/:fundId` | `fund.view` | รายละเอียดกองทุน Policy สมาชิก และบัญชี |
| `PATCH` | `/api/v1/funds/:fundId` | `fund.update` / `fund.policy.update` | แก้ไขรายละเอียด/นโยบายอนุมัติ/สถานะ |
| `GET` | `/api/v1/funds/:fundId/members` | `fund.view` | สมาชิกในกองทุน |
| `POST` | `/api/v1/funds/:fundId/members` | `fund.member.manage` | เพิ่ม/อัปเดตบทบาทสมาชิกกองทุน |
| `DELETE` | `/api/v1/funds/:fundId/members/:memberId` | `fund.member.manage` | นำสมาชิกออกจากกองทุน |
| `GET` | `/api/v1/funds/:fundId/summary` | `fund.view` | สรุปยอดคงเหลือ เงินเข้า/ออกยืนยันแล้ว (จาก Ledger) |
| `GET` | `/api/v1/funds/:fundId/contributions` | `fund.view` | รายการเงินเข้าทั้งหมด |
| `POST` | `/api/v1/funds/:fundId/contributions` | `fund.view` / `contribution.record` | บันทึกเงินเข้า หรือแจ้งโอนพร้อมสลิป (`Idempotency-Key`) |
| `POST` | `/api/v1/funds/:fundId/contributions/:id/confirm` | `contribution.record` | ยืนยันเงินเข้าและ Post Double-entry Ledger |
| `POST` | `/api/v1/funds/:fundId/contributions/:id/reject` | `contribution.record` | ปฏิเสธรายการแจ้งโอนพร้อมเหตุผล |
| `POST` | `/api/v1/funds/:fundId/contributions/:id/cancel` | เจ้าของรายการ / `contribution.record` | ยกเลิกรายการที่ยังไม่ยืนยัน |
| `GET` | `/api/v1/funds/:fundId/categories` | `fund.view` | หมวดหมู่รายจ่ายของกองทุน |
| `POST` | `/api/v1/funds/:fundId/categories` | `expense.record` | เพิ่มหมวดหมู่รายจ่าย |
| `GET` | `/api/v1/funds/:fundId/expenses` | `fund.view` | รายการรายจ่ายทั้งหมด |
| `POST` | `/api/v1/funds/:fundId/expenses` | `expense.record` / `fund.view` | บันทึกรายจ่าย/ค่าใช้จ่ายร่วม (ตรวจ Policy อัตโนมัติ, `Idempotency-Key`) |
| `GET` | `/api/v1/funds/:fundId/transactions` | `fund.view` | ประวัติธุรกรรมที่ `POSTED` แล้ว |
| `GET` | `/api/v1/funds/:fundId/transactions/:txId` | `fund.view` | รายละเอียดธุรกรรม พร้อม Journal Lines (Debit/Credit) และหลักฐาน |
| `POST` | `/api/v1/funds/:fundId/transactions/:txId/reverse` | `contribution.record` / `expense.record` | ทำ Reversal รายการที่ `POSTED` พร้อมเหตุผล (`Idempotency-Key`) |
| `POST` | `/api/v1/funds/:fundId/attachments` | `fund.view` | อัปโหลดหลักฐาน (Magic Bytes check: JPEG/PNG/WebP/PDF <= 5 MB, Private Storage) |
| `GET` | `/api/v1/funds/:fundId/attachments/:attId` | `fund.view` | ดาวน์โหลดไฟล์หลักฐานแบบ Private (`Cache-Control: private, no-store`) |

---

## 4. Approvals, Settlements & Notifications

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/funds/:fundId/approvals` | `fund.view` | คิวรายการรออนุมัติและประวัติการอนุมัติ |
| `POST` | `/api/v1/funds/:fundId/approvals/:expenseId/decide` | `approval.decide` | อนุมัติหรือปฏิเสธ (บังคับ Separation of Duties, `Idempotency-Key`) |
| `GET` | `/api/v1/funds/:fundId/settlements` | `fund.view` | ยอดสุทธิระหว่างสมาชิก แผนโอนเคลียร์ และประวัติการเคลียร์ยอด |
| `POST` | `/api/v1/funds/:fundId/settlements` | `fund.view` | แจ้งโอนเคลียร์ยอดระหว่างสมาชิก |
| `POST` | `/api/v1/funds/:fundId/settlements/:id/confirm` | ผู้รับเงิน / `contribution.record` | ยืนยันรับเงินคืน (ไม่ลงเป็นรายรับกองทุน) |
| `POST` | `/api/v1/funds/:fundId/settlements/:id/reject` | ผู้รับเงิน / `contribution.record` | ปฏิเสธการแจ้งโอนคืนพร้อมเหตุผล |
| `GET` | `/api/v1/notifications` | Authenticated | รายการแจ้งเตือนของผู้ใช้ |
| `GET` | `/api/v1/notifications/unread-count` | Authenticated | จำนวนแจ้งเตือนที่ยังไม่อ่าน |
| `POST` | `/api/v1/notifications/:id/read` | Authenticated | ทำเครื่องหมายว่าอ่านแล้ว |
| `POST` | `/api/v1/notifications/read-all` | Authenticated | ทำเครื่องหมายอ่านแล้วทั้งหมด |

---

## 5. Reports, Fund Closing & Audit Logs (Phase 4)

| Method | Path | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/funds/:fundId/reports?from=YYYY-MM-DD&to=YYYY-MM-DD` | `report.view` | รายงานสรุปกองทุน 8 มุมมองคำนวณจาก Ledger |
| `GET` | `/api/v1/funds/:fundId/reports/export?format=csv\|xlsx&from=&to=` | `report.view` | ส่งออกไฟล์ CSV (UTF-8 BOM) หรือ Excel (`.xlsx` 5 ชีต) |
| `GET` | `/api/v1/funds/:fundId/closing` | `report.view` | ตรวจสอบรายการ 7 ขั้นตอนก่อนปิดกองทุน หรือดูใบสรุปปิดกองทุน |
| `POST` | `/api/v1/funds/:fundId/closing` | `fund.status.update` | กระทบยอดเงินจริง บันทึก `fund_closings` และปิดกองทุนเป็น `CLOSED` (`Idempotency-Key`) |
| `GET` | `/api/v1/funds/:fundId/audit-logs` | `audit.view` | ดูประวัติ Audit Log ของกองทุน (Read-only, รองรับ `action`, `entityType`, `from`, `to`, `limit`, `offset`) |
| `GET` | `/api/v1/organizations/:orgId/audit-logs` | `audit.view` | ดูประวัติ Audit Log ขององค์กร (Read-only) |

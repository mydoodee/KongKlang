# KongKlang — Deployment & Operations Guide (Vercel + Neon)

คู่มือการติดตั้ง, ตั้งค่า Environment, การรัน Migration, และการสำรอง/กู้คืนข้อมูลสำหรับ Production บน **Vercel** และ **Neon PostgreSQL**

---

## 1. Architecture & Recommended Regions

เพื่อให้ Latency ต่ำที่สุดสำหรับผู้ใช้ในประเทศไทย ควรวางทุกบริการในโซนเอเชียตะวันออกเฉียงใต้เหมือนกัน:
- **Vercel Serverless Functions:** `sin1` (Singapore) — กำหนดไว้ใน `vercel.json` (`{ "regions": ["sin1"] }`)
- **Neon PostgreSQL:** `ap-southeast-1` (AWS Singapore)
- **Vercel Blob Storage:** `sin1` (Singapore) — **Access: Private** (ห้ามใช้ Public)
- **Resend Email:** Domain `kongklang.growkub.com` (Verified DKIM/SPF)

---

## 2. Environment Variables

ตั้งค่าใน Vercel Project Settings แยกตาม **Development / Preview / Production** (ห้าม Commit `.env` ลง Git เด็ดขาด):

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | Neon **Pooled** Connection String (`-pooler`) สำหรับ Runtime |
| `DATABASE_URL_UNPOOLED` | Yes | Neon **Direct** Connection String สำหรับ `npm run db:migrate` |
| `NEXT_PUBLIC_APP_URL` | Yes | Production URL เช่น `https://kongklang.growkub.com` |
| `RESEND_API_KEY` | Prod | API Key จาก Resend สำหรับส่งอีเมลยืนยัน รีเซ็ตรหัสผ่าน และคำเชิญ |
| `EMAIL_FROM` | Prod | เช่น `KongKlang <no-reply@kongklang.growkub.com>` |
| `BLOB_READ_WRITE_TOKEN` | Prod | Vercel Blob **Private** Store Token สำหรับเก็บสลิป/ใบเสร็จ |

---

## 3. Database Migration Workflow (Neon + Drizzle)

> ห้ามแก้ไข Schema Production ด้วยมือโดยไม่มีไฟล์ Migration ใน `drizzle/`

1. แก้ไข Schema ใน `src/db/schema/`
2. สร้าง Migration ใหม่:
   ```bash
   npx drizzle-kit generate --name=<descriptive_name>
   ```
3. ทดสอบ Migration บน Neon Branch (Preview/Dev) ก่อน
4. รัน Migration ขึ้น Production (ใช้ `DATABASE_URL_UNPOOLED` อัตโนมัติตาม `drizzle.config.ts`):
   ```bash
   npm run db:migrate
   ```
5. ตรวจสอบว่าตาราง RBAC Seeded ครบ (ทำงานอัตโนมัติและรันซ้ำได้แบบ Idempotent):
   ```bash
   npm run db:seed:rbac
   ```

---

## 4. Deployment Steps

1. ตรวจสอบคุณภาพโค้ดก่อน Push:
   ```bash
   npm run lint
   npm run typecheck
   npm run test
   npm run build
   npm run test:e2e
   ```
2. Push ขึ้น GitHub Branch `main` (เชื่อมต่อกับ Vercel Production) หรือสั่ง Deploy ผ่าน CLI:
   ```bash
   vercel --yes --prod
   ```
3. ตรวจสอบหลัง Deploy:
   - `GET https://kongklang.growkub.com/api/health` → `200 OK`, `database.connected: true`, `latencyMs < 150ms`
   - `GET https://kongklang.growkub.com/manifest.webmanifest` → `200 OK`
   - `GET https://kongklang.growkub.com/sw.js` → `200 OK`

---

## 5. Backup, Point-in-Time Restore (PITR) & Recovery Drill

Neon PostgreSQL รองรับ **Instant Point-in-Time Restore (PITR)** และ Branching:
1. **ก่อนทำ Migration ใหญ่ทุกครั้ง:** สร้าง Snapshot/Branch สำรองใน Neon Console หรือ `neon branches create --name pre-release-YYYYMMDD`
2. **การทดสอบกู้คืนข้อมูล (Recovery Drill):**
   - สร้าง Recovery Branch ณ เวลาที่ต้องการจาก Neon Restore History
   - เชื่อม `DATABASE_URL` ของ Preview Environment ไปยัง Recovery Branch เพื่อตรวจสอบยอด Ledger (`journal_lines`) และ `fund_closings`
   - เมื่อยืนยันความถูกต้องครบถ้วนจึงค่อย Promote หรือทำการ Restore Main Branch
3. **Export Backup ระดับกองทุน:** เจ้าของกองทุนและผู้ตรวจสอบสามารถส่งออกไฟล์ `.xlsx` และ `.csv` รวมถึงพิมพ์ใบสรุปปิดกองทุน (PDF) เก็บไว้เป็นหลักฐานนอกระบบได้ตลอดเวลา

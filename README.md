# KongKlang (กองกลาง)

> **รวมเงิน ใช้ร่วมกัน ตรวจสอบได้**  
> ระบบบริหารเงินกองกลางและค่าใช้จ่ายร่วม สำหรับกลุ่มเพื่อน ครอบครัว กิจกรรม แผนก บริษัท และองค์กร  
> เอกสาร Single Source of Truth: [KongKlang_SPEC.md](./KongKlang_SPEC.md)

---

## สถานะการพัฒนาปัจจุบัน

- **Phase 0 — Foundation** (กำลังดำเนินการ / เสร็จสมบูรณ์ตามแผน)
  - Next.js (App Router) + TypeScript (Strict mode, ห้ามใช้ `any`)
  - Design System สีชมพูอบอุ่น (`#D96C91` / `#FFF9FA`) + ฟอนต์ `Anuphan` + Mobile-first Responsive Shell
  - Neon PostgreSQL + Drizzle ORM + Initial Migration (`users`, `user_profiles`, `auth_sessions`, `auth_tokens`, `audit_logs`, `idempotency_keys`)
  - Database-backed Session Authentication (Register, Login, Logout, Email Verification, Forgot/Reset Password)
  - Structured JSON Logger พร้อม Redaction ข้อมูลลับ, Standardized Error Handling และ `GET /api/health`

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js (App Router) + React + TypeScript |
| Styling | Tailwind CSS v4 + Warm Pink Design Tokens + `Anuphan` |
| Validation & Form | Zod + React Hook Form |
| Database | Neon PostgreSQL |
| ORM & Migration | Drizzle ORM + Drizzle Kit |
| Testing | Vitest + Playwright |
| Hosting | Vercel |

---

## การติดตั้งและรันบนเครื่อง (Local Development)

### 1. ติดตั้ง Dependencies

```bash
npm install
```

### 2. ตั้งค่า Environment Variables

คัดลอก `.env.example` เป็น `.env` หรือ `.env.local` แล้วกรอกค่าจาก Neon Console (**ห้าม Commit `.env` ลง Git**):

```bash
cp .env.example .env.local
```

ตัวแปรสำคัญ:
- `DATABASE_URL` — Neon Pooled Connection String (สำหรับ Runtime)
- `DATABASE_URL_UNPOOLED` — Neon Direct Connection String (สำหรับ `drizzle-kit migrate`)
- `NEXT_PUBLIC_APP_URL` — URL ของแอป (เช่น `http://localhost:3000`)
- `RESEND_API_KEY` *(ไม่บังคับใน Dev)* — หากไม่ใส่ ระบบจะใช้ Dev Console Email Provider

### 3. รัน Database Migration (Neon PostgreSQL)

```bash
npm run db:migrate
```

*(ทางเลือกสำหรับ Development เท่านั้น)* สร้างบัญชีทดสอบ `demo@kongklang.local`:

```bash
npm run db:seed
```

### 4. รันเซิร์ฟเวอร์พัฒนา

```bash
npm run dev
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000` และตรวจสอบสุขภาพระบบที่ `http://localhost:3000/api/health`

---

## คำสั่งทดสอบและตรวจสอบคุณภาพ

```bash
npm run lint        # ตรวจสอบ ESLint (ห้ามใช้ any)
npm run typecheck   # ตรวจสอบ TypeScript strict mode
npm run test        # รัน Vitest Unit & Integration Tests
npm run build       # ทดสอบ Next.js Production Build
npm run test:e2e    # รัน Playwright Mobile (375px) & Desktop (1280px) E2E Tests
```

---

## คู่มือการ Deploy บน Vercel + Neon PostgreSQL

1. สร้างโปรเจกต์บน Neon PostgreSQL และสร้าง Branch แยกตาม Environment (`main` สำหรับ Production, `preview` / `dev` สำหรับ Preview & Local)
2. เชื่อม Repository กับ Vercel (หรือใช้ `vercel` CLI)
3. ตั้งค่า Environment Variables บน Vercel แยกตาม Preview / Production:
   - `DATABASE_URL` (Neon Pooled URL)
   - `DATABASE_URL_UNPOOLED` (Neon Direct URL)
   - `AUTH_SECRET` (สุ่มด้วย `openssl rand -hex 32`)
   - `NEXT_PUBLIC_APP_URL`
   - `RESEND_API_KEY` และ `EMAIL_FROM` (เมื่อพร้อมส่งอีเมลจริง)
4. รัน `npm run db:migrate` ต่อ Neon Database เป้าหมายก่อนหรือระหว่าง Pipeline
5. ตรวจสอบ `GET /api/health` หลัง Deploy ว่า `database.connected` เป็น `true`

---

## โครงสร้างโปรเจกต์ (Modular Monolith)

```text
src/
├── app/                 # Next.js App Router pages & API routes (/api/health, /api/v1/*)
├── components/          # Warm Pink Design System UI, AppShell & Auth Forms
├── db/                  # Neon Pool, Drizzle Schema & Dev Seed
├── lib/                 # env, errors, logger (with redaction), http, rate-limit, email, i18n
└── modules/             # Business Logic & Data Access (auth, audit, ...)
drizzle/                 # Drizzle SQL Migrations
tests/                   # Vitest unit/integration & Playwright E2E tests
```

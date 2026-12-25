# KongKlang (กองกลาง)

> **รวมเงิน ใช้ร่วมกัน ตรวจสอบได้**  
> ระบบบริหารเงินกองกลางและค่าใช้จ่ายร่วม สำหรับกลุ่มเพื่อน ครอบครัว กิจกรรม แผนก บริษัท และองค์กร  
> เอกสาร Single Source of Truth: [KongKlang_SPEC.md](./KongKlang_SPEC.md)

---

## สถานะการพัฒนา (MVP ครบสมบูรณ์พร้อม Pilot Test)

- **Phase 0 — Foundation** ✅ เสร็จสมบูรณ์ (Next.js App Router, Warm Pink Design System, Auth, Audit, Neon + Vercel)
- **Phase 1 — Group & Fund** ✅ เสร็จสมบูรณ์ (Multi-tenant Groups/Organizations, Departments, RBAC 9 Roles / 18 Permissions, Zero-Code Invite Auto-Join, Funds)
- **Phase 2 — Financial Core** ✅ เสร็จสมบูรณ์ (Double-entry Ledger, Exact Satang `BigInt`, Contributions, Expenses, Reversal, Vercel Blob Private Attachments)
- **Phase 3 — Shared Expense & Approval** ✅ เสร็จสมบูรณ์ (4 Split Modes, Greedy Netting Settlements, Multi-Step Approval + SoD, Notifications Center)
- **Phase 4 — Reports, Fund Closing, Audit Log & PWA** ✅ เสร็จสมบูรณ์
  - รายงานสรุปกองทุน 8 มุมมองคำนวณจาก `POSTED` Ledger + ตัวกรองช่วงเวลา
  - ส่งออก **CSV (UTF-8 BOM)**, **Excel (`.xlsx` Multi-sheet)** และ **PDF (Print Statement)**
  - ระบบปิดกองทุน 7 ขั้นตอนพร้อมกระทบยอดเงินจริง (Reconciliation) ลงตาราง `fund_closings` และล็อกธุรกรรมหลังปิด
  - หน้าจอ **Audit Log** แบบ Read-only จำกัดสิทธิ์เฉพาะ `audit.view`
  - **PWA** (`manifest.webmanifest`, App Icons, Service Worker ที่ไม่ Cache API การเงิน, แบนเนอร์สถานะออฟไลน์/ออนไลน์ และปุ่มติดตั้งลงหน้าจอโฮม)
  - Security Hardening (HSTS, CSP, Rate Limiting, Private Storage, Tenant Isolation)

เอกสารเพิ่มเติม:
- [API Documentation (v1)](./docs/API_DOCUMENTATION.md)
- [ER Diagram (29 Tables)](./docs/ER_DIAGRAM.md)
- [Permission Matrix](./docs/PERMISSION_MATRIX.md)
- [Deployment & Operations Guide](./docs/DEPLOYMENT_GUIDE.md)
- [Changelog](./CHANGELOG.md)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript (Strict) |
| Styling | Tailwind CSS v4 + Warm Pink Design Tokens (`#D96C91` / `#FFF9FA`) + `Anuphan` |
| Validation & Form | Zod + React Hook Form |
| Database | Neon PostgreSQL (`ap-southeast-1`) |
| ORM & Migration | Drizzle ORM + Drizzle Kit (29 Tables, 5 Migrations) |
| Private Files | Vercel Blob Private Access (`sin1`) |
| Email | Resend (`kongklang.growkub.com`) |
| PWA | Web App Manifest + Safe Offline Service Worker |
| Testing | Vitest + Playwright (Mobile 375px & Desktop 1280px) |
| Hosting | Vercel (`sin1`) |

---

## การติดตั้งและรันบนเครื่อง (Local Development)

```bash
npm install
cp .env.example .env.local
npm run db:migrate
npm run db:seed:rbac
npm run dev
```

*(ทางเลือกสำหรับ Development เท่านั้น)* สร้างบัญชีทดสอบ `demo@kongklang.local`:

```bash
npm run db:seed
```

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

## โครงสร้างโปรเจกต์ (Modular Monolith)

```text
src/
├── app/                 # Next.js App Router pages, manifest.ts & API routes (/api/health, /api/v1/*)
├── components/          # Warm Pink UI, AppShell, Reports, Audit Log & PWA components
├── db/                  # Neon Pool, Drizzle Schema (29 tables) & Seed Scripts
├── lib/                 # env, errors, logger, money (BigInt), http, rate-limit, email, file-security
└── modules/             # Business Logic (auth, organizations, memberships, funds, contributions, expenses, ledger, approvals, settlements, notifications, reports, audit)
drizzle/                 # Drizzle SQL Migrations (0000 – 0004)
docs/                    # API Docs, ER Diagram, Permission Matrix, Deployment Guide
public/                  # PWA Service Worker (sw.js) & App Icons
tests/                   # Vitest unit/integration & Playwright E2E tests
```

# Changelog

All notable changes to **KongKlang (กองกลาง)** will be documented in this file.

## [1.0.0] — Phase 4 (Reports, Fund Closing, Audit Log & PWA — MVP Complete)

### Added
- Database migration `0004_phase4_reports_closing.sql` adding `fund_closings` (29th table) and `FUND_CLOSED` notification type.
- Implemented Financial Reports engine (`src/modules/reports/reports.service.ts`) covering all 8 Section 4.10 perspectives (Summary In/Out/Balance, Category Breakdown, Member Breakdown, Period Time-Series, Pending Approvals, Shared Expense & Settlement Balances, Posted Transactions, and Closing Snapshot) computed strictly from `POSTED` Ledger lines using `BigInt` satang arithmetic.
- Implemented Export Builder (`src/modules/reports/export.builder.ts`) for UTF-8 BOM CSV (with spreadsheet formula-injection sanitization) and zero-dependency Pure-TS Multi-sheet Excel (`.xlsx`, 5 worksheets), plus Print/PDF Statement view (`/funds/[fundId]/reports/print`).
- Implemented 7-Step Fund Closing & Cash Reconciliation (`src/modules/reports/closing.service.ts`) with atomic preflight checks, exact variance calculation, mandatory variance/unsettled notes, `Idempotency-Key` protection, `CLOSED` status lock across financial mutations, Audit Log (`FUND_CLOSED`), and member notifications.
- Implemented read-only Audit Log Viewer UI (`/funds/[fundId]/audit` & `/organizations/[organizationId]/audit`) and APIs strictly gated by `audit.view` permission.
- Implemented Progressive Web App (PWA): `src/app/manifest.ts`, Warm Pink PNG app icons (`public/icons/*`), offline-safe Service Worker (`public/sw.js` that never caches `/api/*` financial data), `/offline` fallback page, live Offline/Reconnect banner, and PWA Install guidance.
- Hardened HTTP Security Headers (HSTS, CSP, no-cache `/sw.js`), zero-code auto-join from invite links on Register/Login, and added full documentation deliverables (`docs/API_DOCUMENTATION.md`, `docs/DEPLOYMENT_GUIDE.md`, updated `docs/ER_DIAGRAM.md`, `README.md`).
- Added Phase 4 unit tests (`tests/unit/reports-and-export.test.ts`) and full end-to-end Playwright suite (`tests/e2e/phase4-reports-closing-pwa.spec.ts`).

## [0.4.0] — Phase 3 (Shared Expense & Approval)

### Added
- Database migration `0003_phase3_shared_expense_approval.sql` adding 4 tables (`approvals`, `expense_shares`, `settlements`, `notifications`), extending `expenses` with `funding_source`, `required_approvals`, and `split_method`, and adding `SETTLEMENT` to `attachment_entity_type`.
- Implemented deterministic exact-satang Split & Greedy Netting Settlement Engine (`src/modules/settlements/split-calculator.ts`) supporting Equal, Percentage, Custom, and Selected-participant splits with guaranteed sum equality.
- Implemented Multi-Step Approval Workflow (`src/modules/approvals/approvals.service.ts`) supporting 1–2 approver steps per `fund_policies` thresholds, strict Separation of Duties, duplicate-approval prevention, and atomic Double-entry Ledger posting on final approval.
- Implemented Member-to-Member Settlement workflow (`src/modules/settlements/settlements.service.ts`) strictly separated from fund pool revenue, with private receipt attachment support and recipient/manager confirmation.
- Implemented Notification Center (`/notifications`), live unread badge in Mobile Bottom Nav & Desktop Sidebar, low-balance alerts, and Dashboard pending approvals card.
- Added unit tests for split rounding, netting, and approval thresholds plus Phase 3 Playwright Mobile/Desktop E2E tests.

## [0.3.0] — Phase 2 (Financial Core)

### Added
- Database migration `0002_phase2_financial_core.sql` adding 7 financial tables: `expense_categories`, `transactions`, `journal_entries`, `journal_lines` (with single-side positive DB Check constraints), `contributions`, `expenses`, and `attachments`.
- Implemented exact integer minor-unit (Satang) money arithmetic (`src/lib/money.ts`), request-scoped `Idempotency-Key` guard (`src/lib/idempotency.ts`), and Magic Bytes MIME verification (`src/lib/file-security.ts`).
- Implemented Double-entry Ledger engine (`src/modules/ledger/ledger.service.ts`) with atomic DB transaction posting, balanced Debit=Credit verification, immutable journal entries, Reversal workflow with mandatory reason, and ledger-derived Balance Summaries.
- Implemented Contribution / Money In (direct confirmation + member slip submission/confirmation/rejection/cancellation), Expense / Money Out (default + custom categories, policy threshold check for `PENDING_APPROVAL`, immutable posted entries), and Private Attachments powered by Vercel Blob Private Access (`@vercel/blob`) with authenticated tenant-checked streaming.
- Wired Mobile Bottom Nav center `+` button to `/transactions/new`, added `/funds/[fundId]/transactions` and `/funds/[fundId]/transactions/[transactionId]`, and updated Dashboard & Fund Overview to display live Ledger balances.
- Added unit tests for exact decimal arithmetic, Double-entry invariants, and Magic Bytes security plus Phase 2 Playwright Mobile/Desktop E2E tests.

## [0.2.0] — Phase 1 (Group & Fund)

### Added
- Database migration `0001_phase1_group_fund.sql` adding 11 tables: `organizations`, `departments`, `roles`, `permissions`, `role_permissions`, `organization_members`, `invitations`, `funds`, `fund_members`, `fund_policies`, and `fund_accounts` (strictly without mutable `funds.balance`).
- System RBAC seed (`npm run db:seed:rbac`) for all 9 canonical roles (`PLATFORM_ADMIN`, `ORG_OWNER`, `ORG_ADMIN`, `FUND_OWNER`, `FUND_MANAGER`, `APPROVER`, `AUDITOR`, `MEMBER`, `VIEWER`) and 18 permissions.
- Modular Monolith services & API v1 routes for User Profile + email verification resend, Group/Organization & Department management, Invitations (invite link, invite code `KK-XXXXXX`, and optional Resend email delivery), Member role management with last-owner protection, and Multi-fund management with automatic policy and Chart of Accounts setup.
- Mobile-first Warm Pink pages for Onboarding & Dashboard (single-fund switcher card), `/profile`, `/groups`, `/organizations/*`, `/funds/*`, and `/invite/[token]`.
- Added `docs/PERMISSION_MATRIX.md`, `docs/ER_DIAGRAM.md`, RBAC & cross-tenant IDOR unit tests, and Phase 1 Playwright Mobile/Desktop E2E tests.

## [0.1.0] — Phase 0 (Foundation)

### Added
- Initialized Git repository, Next.js App Router, TypeScript strict configuration (`no-explicit-any`), ESLint, Vitest, and Playwright.
- Implemented Warm Pink Design System tokens (`#D96C91`, `#FFF9FA`, `#382D32`, `#39866A`, `#C65C64`, `#C18A43`, `#6687A8`) with `Anuphan` font and Mobile-first App Shell (5-item Mobile Bottom Navigation with Safe Area support + Desktop Collapsible Sidebar).
- Configured Neon PostgreSQL with Drizzle ORM and generated initial migration for `users`, `user_profiles`, `auth_sessions`, `auth_tokens`, `audit_logs`, and `idempotency_keys`.
- Implemented Modular Monolith `auth` and `audit` modules with `crypto.scrypt` password hashing, SHA-256 hashed DB sessions, `HttpOnly`/`SameSite=Lax` cookies (+ Bearer token support), CSRF origin check, sliding-window rate limiting, email verification, and password reset flows.
- Added structured JSON logger with automatic secret redaction, standardized `AppError` handling, global error boundaries, and `GET /api/health` DB connectivity check.
- Added unit, integration, and Playwright Mobile/Desktop E2E smoke tests, development seed script, `.env.example`, and Vercel + Neon deployment documentation.

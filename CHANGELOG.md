# Changelog

All notable changes to **KongKlang (กองกลาง)** will be documented in this file.

## [0.1.0] — Phase 0 (Foundation)

### Added
- Initialized Git repository, Next.js App Router, TypeScript strict configuration (`no-explicit-any`), ESLint, Vitest, and Playwright.
- Implemented Warm Pink Design System tokens (`#D96C91`, `#FFF9FA`, `#382D32`, `#39866A`, `#C65C64`, `#C18A43`, `#6687A8`) with `Anuphan` font and Mobile-first App Shell (5-item Mobile Bottom Navigation with Safe Area support + Desktop Collapsible Sidebar).
- Configured Neon PostgreSQL with Drizzle ORM and generated initial migration for `users`, `user_profiles`, `auth_sessions`, `auth_tokens`, `audit_logs`, and `idempotency_keys`.
- Implemented Modular Monolith `auth` and `audit` modules with `crypto.scrypt` password hashing, SHA-256 hashed DB sessions, `HttpOnly`/`SameSite=Lax` cookies (+ Bearer token support), CSRF origin check, sliding-window rate limiting, email verification, and password reset flows.
- Added structured JSON logger with automatic secret redaction, standardized `AppError` handling, global error boundaries, and `GET /api/health` DB connectivity check.
- Added unit, integration, and Playwright Mobile/Desktop E2E smoke tests, development seed script, `.env.example`, and Vercel + Neon deployment documentation.

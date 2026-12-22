# CURRENT_STATE.md — TrueHire / Career_Lens

> **Last updated:** 2026-12-22 (Functional audit, config alignment, unit test isolation & docs reconciliation)
> **Repository:** Monorepo with `client/` (React 18 + Vite 5 SPA) and `server/` (Express 4 + Prisma 5 + PostgreSQL 15 API).

---

## 1. Current Verification Snapshot (2026-12-22)

| Check | Status | Notes |
| --- | --- | --- |
| **Backend unit/integration tests (`npm run test:server`)** | Fixed & verified (see handover report for exact run) | `server/vitest.config.ts` now pins `NODE_ENV=test` (stops `prisma:error` telemetry noise); `auditClosure.test.ts` isolates `AI_PROVIDER=groq` and stubs Gemini so tests never call external APIs when `GEMINI_API_KEY` is set. Added 4 unit tests for `resolveAiProviderAndKey()` (15 files / 117 tests). |
| **Frontend unit tests (`npm run test:client`)** | Passed (`8/8` files, `34/34` tests) | Pure unit/component tests; no backend required. |
| **Production builds (`npm run build`)** | Passed (`server` `tsc`, `client` `tsc && vite build`) | Emits expected Vite chunk-size warning for lazy-loaded `three-vendor` chunk (>500 kB). |
| **ESLint (`client` / `server`)** | Not configured | No `.eslintrc.*` or `eslint.config.*` exists in either workspace; `client` uses ESLint v10 with legacy `--ext` flags. Root `npm run lint` executes `tsc` + `vite build`. |
| **PostgreSQL 15 & Live DB Workflows** | **Blocked / Unverified on 2026-12-22** | PostgreSQL is not installed or running in this fresh container (`localhost:5433` unreachable; `GET /api/health` returns `503 degraded`). Historical prior-session run (2026-12-06) passed 7/7 Playwright E2E specs against local Postgres 15 with `AI_E2E_MOCK=true`, but E2E was **not** re-run on 2026-12-22. |
| **Live External AI / ATS Calls** | Unverified | `GEMINI_API_KEY` presence is detected in runtime environment (`aiConfigured: true`, `aiProvider: "gemini"`), but live third-party AI completions and live ATS syncs were not executed during this audit. |

---

## 2. Verified Implementation Status (From Source)

| Area | Status | Actual Code Reality |
| --- | --- | --- |
| **Prisma Schema & Migrations** | ✅ Present (`14` models, `5` enums, `7` migrations) | `server/prisma/schema.prisma` defines `User`, `Resume`, `Job`, `SavedJob`, `Application`, `Interview`, `InterviewQuestion`, `Evaluation`, `UserSkill`, `OntologyAlias`, `AiRequestAudit`, `JobSyncAudit`, `ResumeParseAudit`, `FeatureUsageEvent`. Includes `JobSource` enum, `User.refreshTokenHash`, `Interview.transcript` (`Json?` in `20260815131356_init`), and `InterviewQuestion.feedback` (`Json?`). Forward sync migration `20261120000000_sync_schema_and_observability` is checked in. |
| **Auth & Refresh-Token Security** | ✅ Hardened in code (tokens in `localStorage`) | `verifyToken()` / `authMiddleware`, separate `JWT_REFRESH_SECRET` support (`resolvedJwtRefreshSecret`), rotating refresh tokens with SHA-256 `refreshTokenHash` verification, `authLimiter` (10 req / 15 min), `requireRole("ADMIN")`. Note: tokens are stored in browser `localStorage` (`truehire_auth_token`, `truehire_refresh_token`), not HttpOnly cookies. `persistRefreshTokenHash()` intentionally skips DB writes when `NODE_ENV === "test"`. |
| **Production Env Validation** | ✅ Fail-closed in `production` | `server/src/config/env.ts` rejects missing/default/short `JWT_SECRET`, missing/default/non-Postgres `DATABASE_URL`, and wildcard `*` in `CLIENT_URL` when `NODE_ENV === "production"`. `resolveAiProviderAndKey()` aligns `env.ts` with `aiClient.ts` auto-detection (`GROQ_API_KEY` -> `GEMINI_API_KEY` -> `NVIDIA_API_KEY` -> `groq`). |
| **Skill Ontology & Matching** | ✅ Deterministic (`348` canonical skills) | `server/src/services/matching/skillDictionary.ts` contains **348** `canonical:` entries across 9 engineering families. Admin-approved aliases persist in `ontology_aliases` and hydrate into memory on startup (`hydrateOntologyFromDatabase()`). `INSUFFICIENT_DATA` postings are surfaced rather than guessed. |
| **Role-Fit Radar (`/radar`)** | ✅ Implemented | `GET /api/radar` deterministically classifies active jobs into `topBestFit`, `oneSkillBreakouts`, `evidenceShifted`, `needsValidation`, and `deprioritized`. |
| **Resume Intelligence (`/resume`)** | ✅ Implemented (with `localStorage` caveats) | PDF/DOCX upload (<= 5 MB, Multer memory storage + `pdf-parse` / `mammoth`, >= 40 chars) or paste text, Zod-validated AI extraction, parse quality score, inline re-analyze, and section editor (`PATCH /api/resumes/:id/sections` persists optional `rawText`). **Caveats:** Confirm/remove/custom skill toggles persist in `localStorage`; `editEducation` state exists in `ResumeParsedPreview.tsx` without rendered Education edit inputs. |
| **Multi-ATS Job Sync (`/jobs`)** | ⚠️ Best-effort in-process sync | Greenhouse, Lever, and Ashby connectors exist under `server/src/integrations/jobs/`. `jobSyncScheduler.ts` runs in-process (aligned to `6h` default, `ENABLE_STARTUP_JOB_SYNC=false` in `npm run dev`). No distributed lock; curated fallback India/remote listings are included in `greenhouseSyncService.ts`. |
| **Adaptive Mock Interviews (`/interviews/*`)** | ✅ Implemented | Custom deterministic or AI-generated plans, crash-safe raw answer persistence before AI scoring, adaptive follow-up question insertion, and transactional 5-dimension rubric evaluation writing `UserSkill` (`STRONG`/`WEAK`) and `transcript`. Draft answers save to `localStorage` (`truehire_interview_draft_*`). |
| **Tailoring (`/tailor/:jobId`)** | ✅ Implemented (deterministic, no LLM) | Suggests evidence-backed skills, bullet coaching, and metric prompts without fabricating experience. |
| **Application Tracker (`/applications`)** | ✅ Implemented (with `localStorage` caveats) | Kanban/table pipeline across `SAVED`, `APPLIED`, `INTERVIEWING`, `OFFER`, `REJECTED` persisted in PostgreSQL. **Caveat:** per-application notes and status history arrays persist in browser `localStorage` (`truehire_app_notes_*`, `truehire_app_history_*`), not PostgreSQL. |
| **Admin Operations (`/admin`) & Support (`/support`)** | ✅ Implemented | `/admin` is role-gated (`requireRole("ADMIN")`) across 6 observability tabs powered by `AiRequestAudit`, `JobSyncAudit`, `ResumeParseAudit`, and `FeatureUsageEvent`. `/support` (`/contact`) is a client-only `mailto:support@truehire.dev` draft generator. |
| **Monitoring (Sentry)** | ⚠️ Scaffolding only | `server/src/config/sentry.ts` and `client/src/lib/sentry.ts` use dynamic imports; `@sentry/node` and `@sentry/react` are **not** installed in `package.json`. Setting DSNs alone does not enable error capture. |
| **UI Shell & Routes** | ✅ 22+ routes in `client/src/App.tsx` | Dual themes (`dark` default, `swiss` light mode via `localStorage["truehire_theme"]`), `WorkspaceLayout` (`<Outlet />`), `Cmd/Ctrl + K` command palette, lazy-loaded Three.js hero stack with `3D / 2D` toggle and static fallback. Vite dev server proxies `/api` to `http://localhost:5000` (`VITE_API_BASE_URL` defaults to `/api`). |

---

## 3. Confirmed Fixes Applied (2026-12-22)

1. **`server/vitest.config.ts`:** Pinned `NODE_ENV: "test"` inside `test.env` so running `npm run test:server` from a `NODE_ENV=development` shell no longer triggers async Prisma telemetry writes against `postgresql://test:test@localhost:5432/test`.
2. **`server/src/__tests__/auditClosure.test.ts`:** Isolated `AI_PROVIDER="groq"` / `AI_TEST_FAILOVER="true"` (with `beforeEach`/`afterEach` env restoration) and stubbed `geminiClient.callGeminiCompletion` in section 7 so failover unit tests never call real external Gemini endpoints when `GEMINI_API_KEY` is configured on the host.
3. **`server/src/config/env.ts`:** Exported `resolveAiProviderAndKey()` matching `aiClient.ts`'s `resolvePrimaryProvider()` fallback order (`GROQ_API_KEY` -> `GEMINI_API_KEY` -> `NVIDIA_API_KEY` -> `groq`) when `AI_PROVIDER` is omitted. Exposed `resolvedAiProvider` so `GET /api/health` and `GET /api/admin/overview` report accurate non-secret provider readiness.
4. **`server/src/app.ts` & `server/src/services/admin/adminService.ts`:** Surfaced `env.resolvedAiProvider` in `/api/health` and `/api/admin/overview`.
5. **`server/src/services/jobSyncScheduler.ts`:** Aligned fallback `DEFAULT_SYNC_INTERVAL_HOURS` from `24` to `6` to match `env.ts`.
6. **`server/src/__tests__/hardening.test.ts`:** Added 4 unit tests covering `resolveAiProviderAndKey()`.
7. **`.env.example` & Docs (`README.md`, `CURRENT_STATE.md`, `docs/setup.md`, `docs/ai-models.md`):** Reconciled templates, feature/page inventory, and stale claims.

---

## 4. Known Remaining Technical Debt & Gaps

- **No ESLint configuration:** Neither `client/` nor `server/` has an ESLint config file; `client/package.json` uses ESLint v10 with legacy `--ext ts,tsx` flags.
- **Partial `localStorage` persistence:** Resume skill confirm/dismiss/custom lists (`ResumeParsedPreview.tsx`), application notes & status history (`TrackerPage.tsx`), and unsent interview answer drafts (`LiveInterviewPage.tsx`) live in browser storage instead of PostgreSQL.
- **Resume section editor missing Education inputs:** `editEducation` state is loaded and submitted, but only Summary, Experience, and Projects fields are rendered inside the edit card.
- **Minor config fallback drifts:** `nvidiaClient.ts` falls back to `nvidia/nemotron-3.5-super-vl-120b-a12b` while `env.ts`/`render.yaml` default to `meta/llama-3.3-70b-instruct`; `groqClient.ts`/`geminiClient.ts` default timeout to `45000ms` while `env.ts` defaults to `60000ms`.
- **Scoring weight difference:** Matching tactical matrix weights unverified claims at `0.5`, while readiness defensibility uses `0.4`.
- **Sentry SDKs absent:** Install `@sentry/node` and `@sentry/react` before enabling DSNs in production.
- **In-process ATS scheduler:** Works for single-instance dev/small deployments; move to an external cron/worker with locking for multi-instance production.
- **Unused / leftover files:** `client/src/components/NavBar.tsx`, `client/src/components/ui/AceternityPrimitives.tsx`, `server/src/scripts/verifyAi.js`, `client/src/__tests__/e2e.spec.ts`.
- **External operational actions:** Secret rotation in provider dashboards, production DB migration verification (`prisma migrate deploy`), and production CORS/HTTPS smoke testing.
# Ginie production readiness plan

> **Live status (24 Nov 2026):** Supabase project `aeftrgczihbiovthntwu` ("Ginie Production", Mumbai) has all 10 migrations applied
> and verified live (catalog checks + guest API checks). `delete-account` is deployed. Auth URLs point at the Vercel preview.
> Vercel project `ginie` (aviii-sys-projects) has a private preview deployed; production is not promoted yet.
> Next: owner review → promote to production → set production auth URLs → Resend (SMTP + templates) → Render notifier.

Status key: ✅ done and verified in the repo · 👤 needs the project owner (account access, money, or a legal/product decision)

The security and redesign work from the first pass is the foundation (see
[SECURITY.md](SECURITY.md) for the model and the deployment runbook). This plan
covers what a public launch needs on top of it.

## 1. Data integrity and abuse prevention

| | Item | Evidence |
|---|---|---|
| ✅ | Rate limits in the database: 10 job posts a day, 20 offers an hour, 20 messages a minute, one verification resubmission per 10 minutes, 10 reports a day | Triggers in `20261124090000_production_hardening.sql`; tests in `supabase/tests/production.test.ts` |
| ✅ | Reports for jobs, members and messages, with a snapshot of what was reported and the responsible member; admin review with an audit log | `submit_report`, `admin_resolve_report`; admin Reports tab |
| ✅ | Ledger reconciliation: an admin report of balances that predate the ledger, and one-click opening-balance entries that never change a balance | `admin_ledger_report`, `admin_reconcile_ledger`; admin Health tab |
| ✅ | Storage: no public listing of the avatar, portfolio and job-image buckets; public URLs still work | Storage policies; test "lets members see only their own uploads" |

## 2. Product completeness

| | Item | Evidence |
|---|---|---|
| ✅ | In-app notifications for 11 events (new offer, chosen, not chosen, marked done, completed, cancelled, new message, verification result, rating, report, credits granted), written by database triggers, delivered live, one per event | Notification bell in the header; notification tests |
| ✅ | Self-service account deletion: refuses while jobs are in progress; refunds open jobs; removes profile, documents, uploads and message text; disables sign-in; safe to retry | `delete_my_account` plus the `delete-account` edge function; Profile → Delete account |
| ✅ | Privacy and Terms pages that describe what Ginie actually stores, who can see it, and how long it's kept | `/privacy`, `/terms`, linked from the footer and the signup form |
| 👤 | Legal review of the Privacy and Terms text, the 18+ age rule, and the Aadhaar decision (keep image uploads, or move to DigiLocker or offline e-KYC) | Only a qualified person can sign this off |
| ✅ | Notification emails: database outbox, `ginie-notifier` service for Render (Resend API), retries, idempotency, signed one-click unsubscribe, profile opt-out | `20261124120000_email_notifications.sql`, `services/notifier`, `render.yaml`; 9 database tests plus 13 service tests |
| ✅ | Branded sign-up and password-reset email templates; Resend SMTP config ready to enable | `supabase/templates/`, `supabase/config.toml` |
| 👤 | Own a domain, verify it in Resend, create two sending-only API keys, enable SMTP, deploy the notifier on Render, and add the two Vault secrets | `docs/LAUNCH_PROMPT.md`, phases 7–8 |

## 3. Reliability and observability

| | Item | Evidence |
|---|---|---|
| ✅ | Error boundaries (app-wide and per page, resetting on navigation), plus automatic reload when a deploy removes old JavaScript chunks | `ErrorBoundary.tsx`, `monitoring.ts`; `src/test/error-boundary.test.tsx` |
| ✅ | Client error reporting into the database: throttled, de-duplicated, no third party, query strings stripped | `log_client_error`; client error tests |
| ✅ | Admin Health tab: grouped client errors, ledger mismatches | Admin → Health |
| 👤 | Uptime monitoring, database backups and point-in-time recovery | Supabase plan and dashboard |
| 👤 | Schedule the housekeeping jobs (notification and error-log retention) and daily credits | SQL in SECURITY.md |

## 4. Security hygiene

| | Item | Evidence |
|---|---|---|
| ✅ | Known vulnerabilities in production dependencies: **0** (`npm audit --omit=dev`). react-router 6 → 7.18.6 and zod 3 → 4.6.7 were needed for the last two advisories | `package.json`; all tests pass on the new versions |
| ✅ | Unused dependencies removed (framer-motion, next-themes, a font package); stale Bun lockfiles removed so installs are reproducible from one lockfile | `package.json`, `package-lock.json` |
| ✅ | Security headers and a strict Content-Security-Policy, SPA fallback, immutable caching for hashed assets | `public/_headers`, `public/_redirects`, `vercel.json` |
| ✅ | Password policy: at least 8 characters, at signup and on reset | `AuthPage`, `ResetPassword`; UI test |
| 👤 | Supabase Auth dashboard: minimum length 8, leaked-password protection, custom SMTP, redirect URLs for the real domain | See SECURITY.md |
| 👤 | Apply both migrations; delete the old `seed-admin` function and account; deploy the edge functions; set secrets | See SECURITY.md |

## 5. Quality gates

| | Item | Evidence |
|---|---|---|
| ✅ | CI on every push and pull request: typecheck, lint, UI tests, build, and database tests against real Postgres | `.github/workflows/ci.yml` |
| ✅ | 86 database tests (both migrations), including a full rollback and re-apply | `npm run test:db` |
| ✅ | 36 UI tests: guest access, sign-in prompts, redirect safety, reports, legal pages, password rule, error recovery | `npm test` |
| ✅ | Accessibility: axe (WCAG 2.1 A/AA) on 21 pages as guest, member, helper and admin: 71 issues found, **0 remaining** | Dusty purple reserved for icons and decoration; darker secondary text on tinted surfaces; underlined inline links; ARIA roles |
| ✅ | A title on every page; `.env.example` for setup | `usePageTitle`; `.env.example` |

## 6. Launch checklist (owner)

| | Item |
|---|---|
| ✅ | Website hosting config for Vercel (`vercel.json`), with Netlify/Cloudflare equivalents (`public/_headers`) kept identical by `src/test/hosting.test.ts`; preview deployments show a "Preview" banner |
| 👤 | Choose the domain, then confirm the security headers are applied in production |
| 👤 | Map tiles: OpenStreetMap's public tile servers aren't meant for production traffic. Use a provider with a key (MapTiler, Stadia, etc.) and add its domain to the CSP |
| 👤 | Fonts load from Google Fonts. Self-host them for privacy and speed if you prefer (update the CSP accordingly) |
| 👤 | Decide whether daily credits stay at 5 a day, and how you'll watch for credit inflation |
| 👤 | Define launch success metrics (for example: share of jobs that get an offer within 24 h, share completed, reports per 100 jobs) and how you'll measure them |
| 👤 | Run one end-to-end journey on staging with real accounts: sign up, post, offer, choose, chat, mark done, confirm, rate, report, delete account |

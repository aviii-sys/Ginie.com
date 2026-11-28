# Ginie security model and deployment runbook

## The model in one paragraph

The browser is never trusted with credits, roles, verification or job state.
Guests read only two views, `public_jobs` and `public_profiles`. They expose
public columns, round coordinates to about 1 km, and cannot be written through.
Signed-in members read their own rows through RLS. Every change to credits, job
state, ratings or verification goes through one `SECURITY DEFINER` function
that checks `auth.uid()`, locks the rows it touches, and either fully succeeds
or changes nothing. Admin actions are functions too, and each one writes its
own audit-log entry.

## Trusted operations

| Function | Who may call it | What it guarantees |
|---|---|---|
| `post_job` | active member | Validates input, locks the balance row, deducts the reward, creates the job, holds escrow, writes the ledger. Atomic. |
| `place_bid` | active member, not the poster | Job must be open; one offer per member per job. |
| `select_helper` | the poster | Job must be open; closes the other offers. |
| `mark_job_done` | the chosen helper | Records "done"; never moves credits. |
| `confirm_completion` | the poster only | Locks the job (`FOR UPDATE`) and pays the escrow to the helper exactly once. |
| `cancel_job` | the poster (before a helper is chosen) or an admin | Refunds escrow exactly once. |
| `submit_rating` | the two participants of a completed job | Once per person per job. |
| `submit_verification` | active member | Stores only the last 4 Aadhaar digits; documents must be in the caller's own private folder; frozen after approval. |
| `admin_*` | admins | Release/refund escrow (release requires a chosen helper), grant credits with a reason, suspend/restore, review verifications, remove jobs (refunds first). All logged. |
| `grant_daily_credits` | `service_role` / `pg_cron` only | Once per member per day (IST), serialised with an advisory lock. |
| `submit_report` | active member | Reports a job, member or message (messages only by someone in that chat). Stores a snapshot and the responsible member; one open report per target; 10 a day. |
| `admin_resolve_report` | admins | Resolves or dismisses once, with notes; logged. |
| `mark_notifications_read` | the owner | Marks the caller's own notifications read. Notifications themselves are written only by database triggers. |
| `delete_my_account` | the member | Refuses while jobs are in progress; refunds open jobs; withdraws offers; redacts messages and review text; deletes verification, roles and notifications; anonymises and hides the profile; returns the files to remove. Idempotent. |
| `log_client_error` | anyone | Throttled (20 per member per 10 min, 60 a minute for all guests), size-capped, query strings stripped. |
| `admin_ledger_report` / `admin_reconcile_ledger` | admins | Lists balances that don't match their ledger; records an `opening_balance` entry for each without changing any balance. |

**Rate limits** (triggers, so they apply to every path): 10 job posts a day, 20 offers an hour, 20 messages a minute, one verification resubmission per 10 minutes.

`complete_job` still exists for old clients, but now has the same rules as `confirm_completion`.

## Deploying

There are two migrations, applied in order:
`20261123120000_security_hardening_and_public_access.sql`, then
`20261124090000_production_hardening.sql`. Do this on a staging project first if you have one.

1. **Back up the database** (Dashboard → Database → Backups, or `pg_dump`).
2. **Check the live schema matches the migrations.** The migration was written
   against the six migrations in this repo. If policies or columns were changed
   by hand in the dashboard, compare them before applying.
   ```sql
   select tablename, policyname, cmd from pg_policies where schemaname in ('public','storage') order by 1, 2;
   ```
3. **Apply the migrations**: `supabase db push`, or run both files in order in the SQL editor.
4. **Regenerate types**:
   `supabase gen types typescript --project-id <id> > src/integrations/supabase/types.ts`.
   The file in the repo was edited by hand to match the migration.
5. **Deploy the edge functions**: `supabase functions deploy delete-account` and
   `supabase functions deploy daily-credits`. Restrict `delete-account` to your site(s) with
   `supabase secrets set ALLOWED_ORIGINS=https://your-domain,https://other-host` (comma-separated).
6. **Schedule the housekeeping jobs** (see below).
7. **Set the Auth settings** (see below).
8. **Deploy the frontend.** The new UI depends on the new views, tables and functions,
   so deploy it after step 3, not before.

To roll back, run the rollback files newest first:
`supabase/rollbacks/20261124090000_production_hardening.down.sql`, then
`supabase/rollbacks/20261123120000_security_hardening_and_public_access.down.sql`.
The second one re-opens every vulnerability, so use it only to recover from a failed deploy.

## One-off clean-up for the old `seed-admin` function

The old function created `admin@admin.com` with the password `admin@123`, and
anyone could call it.

1. Delete the deployed function: `supabase functions delete seed-admin`.
2. In Authentication → Users, delete `admin@admin.com`, or at least change its
   password. Treat the old password as public.
3. Grant admin to a real account from the SQL editor (never from the app):
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = '<your admin email>'
   on conflict do nothing;
   ```

## Daily credits

Pick one of these:

- **Recommended: pg_cron, no HTTP endpoint.** The SQL function runs every day at midnight IST.
  ```sql
  select cron.schedule('ginie-daily-credits', '30 18 * * *', $$select public.grant_daily_credits()$$);
  ```
- **Keep the edge function.** Set a secret of at least 32 random characters:
  `supabase secrets set DAILY_CREDITS_SECRET=...`, then deploy it. Callers must
  send `x-cron-secret: <secret>`. Without the secret the function returns 503
  for everyone.

Any existing schedule that calls the old URL will stop crediting until one of
these is done. The function now fails closed.

## Email

**Auth emails** (confirm sign-up, reset password) are sent by Supabase Auth
through **Resend SMTP**. The templates are in `supabase/templates/`; enable the
`[auth.email.smtp]` block in `supabase/config.toml` once the sending domain is
verified in Resend. Supabase's built-in sender only reaches members of your
Supabase organisation.

**Notification emails** are sent by `ginie-notifier` (`services/notifier`, deployed
on Render from `render.yaml`):

1. Email-worthy notifications enter an outbox (`notifications.email_state = 'pending'`)
   and are due 10 minutes later. Already-read notifications, members who opted out
   (`profiles.email_notifications = false`) and deleted accounts are skipped.
2. pg_cron runs `private.nudge_notifier()` every 2 minutes. When something is due, it
   POSTs to `<notifier>/drain` with `x-notifier-secret`. The URL and secret are read
   from Supabase Vault (`notifier_url`, `notifier_secret`); without them the nudge does nothing.
3. The notifier claims emails with `claim_notification_emails` (service role only,
   `FOR UPDATE SKIP LOCKED`), sends through the Resend API with an idempotency key per
   notification, and records results with `complete_notification_emails`. Failures
   retry after 2, 4, 8 and 16 minutes, then become `failed`. Abandoned claims are
   picked up again after 10 minutes.
4. Every email carries a signed one-click unsubscribe link (RFC 8058). GET only
   shows a confirmation; POST unsubscribes. Job titles and names are HTML-escaped;
   links can only point at the site.

The service-role key lives only in Render's environment. The notifier has no
runtime dependencies (plain `fetch`) and logs notification ids, never addresses.
To stop notification emails immediately, delete the Vault secret `notifier_url`.

## Housekeeping jobs (pg_cron)

The Privacy page promises these retention periods, so schedule them:

These, plus daily credits and the email nudge, are scheduled by the migrations
(`20261124110000_scheduled_jobs.sql`, `20261124120000_email_notifications.sql`).
Check them with `select jobname, schedule from cron.job;`.

## Supabase Auth settings (dashboard)

- Minimum password length: **8** (the app enforces 8 too).
- Enable leaked-password protection if your plan includes it.
- Keep email confirmation **on**.
- Set up **custom SMTP**. The built-in sender is heavily rate limited and is not meant for real users.
- Site URL and redirect URLs: your production domain, plus `/auth/callback` and `/reset-password`.

## Hosting

`vercel.json` (Vercel), `render.yaml` (Render Blueprint) and `public/_headers`
(Netlify, Cloudflare Pages) each set the same Content-Security-Policy and
security headers, plus long-lived caching for hashed assets, and each serves
the app for client-side routes (`public/_redirects` on Netlify).
`src/test/hosting.test.ts` fails if they drift apart.

When the site is served from more than one host:
- add every host's `/auth/callback` and `/reset-password` to the Auth redirect URLs;
- list every host in the `delete-account` function's `ALLOWED_ORIGINS` secret (comma-separated).
If Supabase is served from a custom domain, add it to `img-src` and `connect-src`
in both files. Hosts that ignore these files (for example some managed
builders) need the same headers configured in their dashboard.

## Running the tests

```sh
npm test          # UI: guest access, auth prompts, redirect safety (mocked Supabase client)
npm run test:db   # Database: 86 tests against real Postgres; needs initdb/pg_ctl/psql (PostgreSQL 15+)
```

`test:db` starts a throwaway Postgres, applies a minimal stand-in for
Supabase's `auth`/`storage` schemas and API roles (`supabase/tests/bootstrap.sql`),
applies every migration, runs the tests, rolls everything back (newest first),
checks the original policies are restored, re-applies, and runs the tests again.
CI (`.github/workflows/ci.yml`) runs all of this on every push and pull request.

## Known limits

- **Views read past RLS by design.** The Supabase linter reports `public_jobs`
  and `public_profiles` as "security definer views". This is intentional: they
  list their columns explicitly, and API roles have SELECT only.
- **Existing data is not rewritten.** Ledger rows before the migration may not
  add up to current balances, because earlier client-side writes could fail
  silently. Jobs posted earlier may contain a precise address in their free-text
  area field. Older chat images remain at their public URLs in `job-images`.
- **Aadhaar.** Images of the card are stored, in a private bucket. Check current
  UIDAI rules on storing Aadhaar copies before going live; DigiLocker or offline
  e-KYC may be required.

# Launch Ginie: Vercel + Supabase + Resend + Render notifier (agent prompt)

Paste everything below the line into an AI coding agent (for example Claude
Code) opened in this repository. You (the owner) must be present to sign in,
paste secrets into dashboards, and approve the checkpoints.

---

You are launching **Ginie**, a neighbourhood help exchange, to production. The
code in this repository is finished and tested. Wire it to my accounts, deploy
it, and verify it end to end. Work carefully: this is a real production launch.

## The architecture (already decided, don't change it)

| Piece | Service | Notes |
|---|---|---|
| Website (React SPA) | **Vercel**, production | `vercel.json`: build, security headers, SPA fallback. Preview deployments act as staging. |
| Database, auth, storage, realtime | **Supabase**, project `aeftrgczihbiovthntwu` (already created by me, should be empty) | 10 migrations in `supabase/migrations/`; auth settings as code in `supabase/config.toml`. |
| Sign-up and password-reset emails | **Supabase Auth through Resend SMTP** | Templates in `supabase/templates/`; SMTP block in `config.toml` is commented out until the domain is verified. |
| Notification emails ("new offer", "you've been chosen", …) | **Render** service `ginie-notifier` in Render project `prj-dc2hujjrjlhs73cpss2g`, sending through the **Resend API** | Code in `services/notifier/`, Blueprint in `render.yaml`. |

**Who handles auth: Supabase Auth, and only Supabase Auth.** Vercel serves static files and
Render only sends notification emails. Every RLS policy and database function depends on
`auth.uid()`, so never add another auth provider.

**How notification emails flow:**
1. Database triggers write in-app notifications. Email-worthy ones become `pending` in an
   outbox and are due 10 minutes later. If the member read it in the app by then, no email is sent.
2. Every 2 minutes, pg_cron runs `private.nudge_notifier()`. When something is due, it POSTs
   to `<render URL>/drain` with a shared secret. The URL and secret are read from Supabase Vault.
3. The notifier claims the due emails atomically, sends them through Resend with idempotency
   keys, and records the results. Failures retry with backoff. On Render's free plan it sleeps
   when idle; the ping wakes it and it drains on startup.
4. Every email has a signed one-click unsubscribe link. Members can also switch emails off on
   their profile.

Read `docs/SECURITY.md` and `docs/PRODUCTION_READINESS.md` before acting.

## Ground rules (non-negotiable)

1. **Secrets never pass through you, this chat, the logs or git.** That means the database
   password, the service-role key, Resend API keys and the notifier secret.
   - I type them directly into the Supabase, Render or Resend dashboards, or into a
     git-ignored file using my own Terminal.
   - Never print, echo or `cat` a secret.
   - Load the DB password only with `set -a; . ./.env.supabase.local; set +a` inside the
     command that needs it.
2. **Public by design:** the Supabase URL and the publishable (anon) key may go into `.env`
   and Vercel. **The service-role key goes only into Render.**
3. **Never run `npm run test:db` against Supabase.** It's for the local throwaway Postgres only.
4. **Never edit a migration that has been applied.** If one fails remotely, STOP, show me the
   error, and propose a fix-forward migration.
5. **STOP and ask before:** applying migrations, `config push`, promoting to production, any
   SQL that changes data, pushing to GitHub, and enabling SMTP.
6. When I need to do something interactive, give me the exact steps and wait.
7. Keep a running log. Finish with the report at the end.

## Phase 0: Preflight (local, read-only)

1. Run `git status` and summarise the changes.
2. Run the gates and confirm each one:
   - `npm ci`
   - `npm run typecheck`
   - `npm run lint`
   - `npm test`, which should report 56 passing (UI and notifier)
   - `npm run test:db`, which should report 95 passing, including rolling back and
     re-applying all four new migrations
   - `npm run build`
   - `npm audit --omit=dev`, which should find 0 vulnerabilities
   - `(cd services/notifier && npm ci && npm run build)`
3. Checkpoint locally:
   - `git switch -c launch/production`
   - commit everything except secrets
   - confirm no `.env*` file is staged except `.env.example`.

## Phase 1: Sign-in and secrets file (owner, in my own Terminal window, not this chat)

Ask me to run these in a separate Terminal, in the repository folder:
```
npx --yes supabase@2.58.5 login
npx --yes vercel@48.10.2 login
printf 'Supabase DB password: '; read -rs P; echo; printf 'SUPABASE_PROJECT_REF=aeftrgczihbiovthntwu\nSUPABASE_DB_PASSWORD=%s\n' "$P" > .env.supabase.local; chmod 600 .env.supabase.local; unset P
```
(Works in both zsh, the macOS default, and bash. `read -s -p` does **not** work in zsh.)
If I've forgotten the DB password, I can reset it in Supabase → Project Settings → Database.

Then verify, without revealing anything:
- `git check-ignore .env.supabase.local` succeeds.
- `npx --yes supabase@2.58.5 projects list` shows `aeftrgczihbiovthntwu`. Record its region and status.
- `npx --yes vercel@48.10.2 whoami` works.

## Phase 2: Database

1. Link: `set -a; . ./.env.supabase.local; set +a; npx --yes supabase@2.58.5 link --project-ref "$SUPABASE_PROJECT_REF" --password "$SUPABASE_DB_PASSWORD"`.
2. Run `migration list`. The remote should have **no** migrations. If it has tables or migrations
   already, STOP and show me.
3. Dry run with `db push --dry-run`; it should list all 10 migrations. **STOP for approval**,
   then run `db push`, then `migration list` to confirm local and remote match.
4. **Verify the live security model** with read-only catalog queries. Ask me for the
   **Session pooler** host from Dashboard → Connect, then connect with
   `PGPASSWORD="$SUPABASE_DB_PASSWORD" psql "host=<POOLER_HOST> port=5432 dbname=postgres user=postgres.$SUPABASE_PROJECT_REF sslmode=require"`
   and confirm:
   - `select count(*) from pg_policies where policyname in ('Users can view all profiles','Users can insert own role','Participants can rate');` returns 0.
   - `select has_table_privilege('anon','public.profiles','select'), has_table_privilege('anon','public.public_jobs','select'), has_table_privilege('anon','public.public_profiles','update');` returns f, t, f.
   - `select proname, has_function_privilege('authenticated', oid, 'execute') from pg_proc where proname in ('grant_daily_credits','claim_notification_emails','complete_notification_emails','unsubscribe_email_notifications');` returns false for all.
   - `select jobname, schedule from cron.job order by 1;` returns the 4 `ginie-*` jobs, including `ginie-email-nudge` every 2 minutes.
   - `select tablename from pg_publication_tables where pubname = 'supabase_realtime';` includes `messages` and `notifications`.
   - `select id, public from storage.buckets order by 1;` returns 5 buckets; `aadhaar-docs` and `chat-images` are private.
5. Dashboard → Settings → Data API: the exposed schemas are only `public` and `graphql_public`.
6. Regenerate the types:
   `npx --yes supabase@2.58.5 gen types typescript --project-id "$SUPABASE_PROJECT_REF" --schema public > src/integrations/supabase/types.ts`
   Then run `npm run typecheck`. Fix call sites if needed, never the security model.

## Phase 3: Edge function

1. Deploy: `npx --yes supabase@2.58.5 functions deploy delete-account --project-ref "$SUPABASE_PROJECT_REF" --use-api`.
   If `--use-api` isn't supported, stop: I'd need Docker.
2. Ask me to confirm in Dashboard → Settings → API Keys that the legacy anon and service_role
   keys are enabled (the function uses them).

## Phase 4: Point the app at Supabase

1. `cp .env .env.lovable.bak`, and confirm it's git-ignored.
2. Get the **anon** key with `projects api-keys`. Print only the anon row, never service_role.
   Write `.env`:
   ```
   VITE_SUPABASE_URL=https://aeftrgczihbiovthntwu.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<anon key>
   VITE_SUPABASE_PROJECT_ID=aeftrgczihbiovthntwu
   ```
3. Run `npm run build && npm run preview`. The home page and `/jobs` should show empty states,
   not error states.

## Phase 5: Vercel

1. `npx --yes vercel@48.10.2 link --yes --project ginie`.
2. Add the variables for **production** and **preview**:
   - the three `VITE_SUPABASE_*` values above;
   - for **preview only**, `VITE_APP_ENV=preview`, which shows a banner so previews are never
     mistaken for the real site.

   For example: `printf '%s' "<value>" | npx --yes vercel@48.10.2 env add VITE_SUPABASE_URL production`.
   Never add the service-role key.
3. Deploy a preview with `npx --yes vercel@48.10.2 deploy`. If it returns 401 (Deployment
   Protection), I'll check it in my browser.
4. **STOP for approval**, then `npx --yes vercel@48.10.2 deploy --prod`. Record the production
   URL; ask me if I'll use a custom domain.
5. Verify:
   - `curl -sI <prod>/` shows the CSP, HSTS, `x-frame-options: DENY`, nosniff and referrer-policy headers.
   - `<prod>/jobs` and `<prod>/job/x` both return 200.
   - `/assets/*` files are `immutable`.
   - In a headless browser, `/`, `/jobs`, `/helpers`, `/privacy` and `/auth` load with no
     console errors and no CSP violations.

## Phase 6: Auth URLs

1. Edit `supabase/config.toml`:
   - `site_url`: the production URL.
   - `additional_redirect_urls`: `<prod>/auth/callback`, `<prod>/reset-password`,
     `https://ginie-*-<vercel-scope>.vercel.app/**`, and keep the localhost entries.
2. Run `config push --project-ref "$SUPABASE_PROJECT_REF"`. **Show me the diff and STOP for
   approval.** Only auth settings and the two templates may change; abort if anything else would.
3. `npx --yes supabase@2.58.5 secrets set ALLOWED_ORIGINS=<prod URL> --project-ref "$SUPABASE_PROJECT_REF"`.

## Phase 7: Resend (owner, guided)

1. I create a Resend account and add **my domain**. Resend needs a domain I own; a
   `vercel.app` address won't work. I add the DNS records Resend shows at my domain registrar,
   and wait until the domain shows **Verified**.
2. I create **two** API keys with "Sending access" only:
   - one for Supabase SMTP;
   - one for the notifier.

   Separate keys mean either can be revoked without breaking the other. I keep both to myself.
3. Supabase SMTP:
   - Uncomment the `[auth.email.smtp]` and `[auth.rate_limit]` blocks in `supabase/config.toml`.
   - Set `admin_email` to `no-reply@<my domain>`.
   - I run `export RESEND_SMTP_KEY=…` in my own Terminal, so it never appears in chat.
   - Then `config push` **with my approval**, from that same Terminal.
   - Test: sign up with an email address **outside** my Supabase organisation. The confirmation
     email should arrive using the Ginie template.

## Phase 8: Render notifier

1. **STOP and ask before pushing.** Render builds from GitHub, so push `launch/production`.
   Warn me if Lovable still syncs this repo; I should disconnect it first.
2. I open Render project `prj-dc2hujjrjlhs73cpss2g`, then **New → Blueprint**, choose this repo
   and branch `launch/production`, and move the `ginie-notifier` service into the project if
   needed. I fill in these values in Render myself:
   - `SUPABASE_URL` = `https://aeftrgczihbiovthntwu.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY` (from the Supabase dashboard)
   - `RESEND_API_KEY` (the notifier key)
   - `EMAIL_FROM` = `Ginie <notifications@my domain>`
   - `SITE_URL` = the Vercel production URL

   Render generates `NOTIFIER_SECRET` and `UNSUBSCRIBE_SECRET` itself.
3. After the deploy, check `curl -s <render URL>/health` returns `{"ok":true}` and that a POST
   to `/drain` without the secret returns 401.
4. I connect Supabase to the notifier by running this in the Supabase **SQL Editor** (not
   through you), pasting the secret from Render:
   ```sql
   select vault.create_secret('<render URL>', 'notifier_url');
   select vault.create_secret('<NOTIFIER_SECRET from Render>', 'notifier_secret');
   ```
   Verify with names only, never values: `select name from vault.secrets order by 1;` should
   list `notifier_secret` and `notifier_url`.
5. Add the Render URL to the delete-account allow-list only if Render ever serves pages to
   members; it doesn't by default.

## Phase 9: First admin and the end-to-end journey (with me)

1. I sign up on production and confirm my email. **STOP for approval**, then grant admin:
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = '<my email>' on conflict do nothing;
   ```
2. Walk me through this journey with a second account, and confirm each step:
   - The welcome credits (10) appear.
   - A posts a job; the credits are held.
   - B, as a guest, clicks "Place a bid", signs in, lands back on the job, and offers.
   - A gets an in-app notification. **If A doesn't open it, A gets an email within about
     10–14 minutes.**
   - A chooses B, they chat (with an image), B marks the job done, A confirms, and B is paid.
   - Both rate each other.
   - A report appears in Admin → Reports.
   - The email's **Unsubscribe** link shows a confirm page, and confirming turns emails off.
     The profile switch shows "Emails off".
   - Admin → Health shows no errors.
   - Profile → Delete account works on a throwaway account.
3. Check the outbox with
   `select email_state, count(*) from public.notifications group by 1;`.
   Nothing should be stuck in `sending` or `failed`; if anything is, show me `email_error`.

## Phase 10: Wrap-up

1. Update `README.md` "Getting started", and tick the items in `docs/PRODUCTION_READINESS.md`.
2. **STOP: ask me** about opening a pull request from `launch/production`. CI will run on it.
3. Remind me to unpublish the old Lovable site and disconnect Lovable's GitHub sync.

## If something goes wrong

- **Website:** `npx --yes vercel@48.10.2 rollback`.
- **Notifier:** roll back to the previous deploy in Render. To stop emails immediately, delete
  the Vault secret `notifier_url`; the nudge becomes a no-op.
- **Database:** stop and ask. Only use `supabase/rollbacks/` (newest first) with my approval,
  after a backup.
- **Emails not arriving:**
  - Auth emails: check Supabase → Auth → Logs, the SMTP settings and the rate limits.
  - Notifications: check the outbox query above, the Render logs (ids only), and Resend → Logs.

## Final report

- The Supabase project (ref and region), the production URL, the Vercel project, and the
  Render service URL. Never any secret.
- Each phase: done, skipped (with the reason), or blocked (with the exact error).
- Verification results: the catalog checks, headers, browser checks, the journey, and email
  delivery (auth and notification).
- What's still my job: anything blocked, legal review of Privacy and Terms, unpublishing Lovable.

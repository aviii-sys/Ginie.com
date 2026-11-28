-- =============================================================================
-- Ginie: email notifications (outbox for the Render notifier service)
-- =============================================================================
--
--   * profiles.email_notifications: members can switch notification emails off.
--   * notifications gains outbox columns. Email-worthy notifications start as
--     'pending' and become due 10 minutes later; if the member has read the
--     notification in the app by then, no email is sent.
--   * claim_notification_emails / complete_notification_emails: used by the
--     notifier (service role only). Claims are atomic (FOR UPDATE SKIP LOCKED),
--     failures retry with backoff, and stuck claims are recovered.
--   * nudge_notifier(): pg_cron calls it every 2 minutes. When something is
--     due, it pings the notifier over pg_net, waking it on Render's free tier.
--     The URL and shared secret come from Supabase Vault; nothing secret lives
--     in this file.
--
-- Rollback: supabase/rollbacks/20261124120000_email_notifications.down.sql
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN NOT NULL DEFAULT true;

GRANT UPDATE (email_notifications) ON public.profiles TO authenticated;

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS email_state TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS email_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS email_next_attempt_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS email_claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS emailed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS email_error TEXT;

DO $$
BEGIN
  ALTER TABLE public.notifications ADD CONSTRAINT notifications_email_state_check
    CHECK (email_state IN ('none', 'pending', 'sending', 'sent', 'skipped', 'failed'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_notifications_email_due
  ON public.notifications(email_next_attempt_at)
  WHERE email_state IN ('pending', 'sending');


-- Which notifications deserve an email, and how long to wait for the member to
-- see them in the app first.
CREATE OR REPLACE FUNCTION private.email_policy(_kind TEXT)
RETURNS INTERVAL
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN _kind IN ('new_offer', 'offer_accepted', 'job_marked_done', 'job_completed',
                   'job_cancelled', 'new_message', 'verification_reviewed')
      THEN interval '10 minutes'
    ELSE NULL
  END
$$;

CREATE OR REPLACE FUNCTION private.queue_notification_email()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  _delay INTERVAL := private.email_policy(NEW.kind);
BEGIN
  IF _delay IS NOT NULL THEN
    NEW.email_state := 'pending';
    NEW.email_next_attempt_at := now() + _delay;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS queue_notification_email ON public.notifications;
CREATE TRIGGER queue_notification_email BEFORE INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION private.queue_notification_email();


-- Claims up to _limit due emails for the notifier. Read, opted-out and deleted
-- members are skipped here, so the notifier only ever sees emails to send.
CREATE OR REPLACE FUNCTION public.claim_notification_emails(_limit INTEGER DEFAULT 25)
RETURNS TABLE (
  notification_id UUID,
  recipient_id UUID,
  recipient_email TEXT,
  recipient_name TEXT,
  kind TEXT,
  title TEXT,
  body TEXT,
  link TEXT
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _ids UUID[];
BEGIN
  SELECT array_agg(s.id) INTO _ids
    FROM (
      SELECT n.id
        FROM public.notifications n
       WHERE (n.email_state = 'pending' AND n.email_next_attempt_at <= now())
          OR (n.email_state = 'sending' AND n.email_claimed_at < now() - interval '10 minutes')
       ORDER BY n.email_next_attempt_at
       LIMIT greatest(1, least(coalesce(_limit, 25), 100))
       FOR UPDATE SKIP LOCKED
    ) s;

  IF _ids IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.notifications n
     SET email_state = 'skipped', email_claimed_at = NULL
    FROM public.profiles p
   WHERE n.id = ANY(_ids)
     AND p.user_id = n.user_id
     AND (n.read_at IS NOT NULL OR NOT p.email_notifications OR p.is_deleted OR p.deleted_at IS NOT NULL);

  RETURN QUERY
  UPDATE public.notifications n
     SET email_state = 'sending', email_claimed_at = now(), email_attempts = n.email_attempts + 1
    FROM auth.users u
   WHERE n.id = ANY(_ids)
     AND n.email_state IN ('pending', 'sending')
     AND u.id = n.user_id
     AND u.email IS NOT NULL
  RETURNING n.id, n.user_id, u.email::text, private.first_name(n.user_id), n.kind, n.title, n.body, n.link;
END;
$$;

-- Records the outcome. _failed is [{"id": "...", "error": "..."}]. Failures retry
-- after 2, 4, 8, 16 minutes, then stop as 'failed'.
CREATE OR REPLACE FUNCTION public.complete_notification_emails(_sent UUID[], _failed JSONB DEFAULT '[]'::jsonb)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _f JSONB;
BEGIN
  UPDATE public.notifications
     SET email_state = 'sent', emailed_at = now(), email_claimed_at = NULL, email_error = NULL
   WHERE id = ANY(coalesce(_sent, '{}')) AND email_state = 'sending';

  FOR _f IN SELECT * FROM jsonb_array_elements(coalesce(_failed, '[]'::jsonb)) LOOP
    UPDATE public.notifications
       SET email_state = CASE WHEN email_attempts >= 5 THEN 'failed' ELSE 'pending' END,
           email_next_attempt_at = now() + make_interval(mins => power(2, least(email_attempts, 5))::int),
           email_claimed_at = NULL,
           email_error = left(coalesce(_f->>'error', 'unknown error'), 500)
     WHERE id = (_f->>'id')::uuid AND email_state = 'sending';
  END LOOP;
END;
$$;

-- Used by the notifier's one-click unsubscribe link, after it has verified the
-- signed token.
CREATE OR REPLACE FUNCTION public.unsubscribe_email_notifications(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles SET email_notifications = false WHERE user_id = _user_id;
  RETURN FOUND;
END;
$$;

-- Pings the notifier when something is due. A no-op until the Vault secrets
-- 'notifier_url' and 'notifier_secret' exist (and wherever pg_net or Vault
-- are missing, such as local tests).
CREATE OR REPLACE FUNCTION private.nudge_notifier()
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _url TEXT;
  _secret TEXT;
BEGIN
  IF to_regclass('vault.decrypted_secrets') IS NULL OR to_regnamespace('net') IS NULL THEN
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.notifications
     WHERE (email_state = 'pending' AND email_next_attempt_at <= now())
        OR (email_state = 'sending' AND email_claimed_at < now() - interval '10 minutes')
  ) THEN
    RETURN;
  END IF;

  EXECUTE $q$SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'notifier_url'$q$ INTO _url;
  EXECUTE $q$SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'notifier_secret'$q$ INTO _secret;
  IF _url IS NULL OR _secret IS NULL THEN
    RETURN;
  END IF;

  EXECUTE $q$SELECT net.http_post(url := $1, headers := $2, body := '{}'::jsonb, timeout_milliseconds := 10000)$q$
    USING rtrim(_url, '/') || '/drain',
          jsonb_build_object('content-type', 'application/json', 'x-notifier-secret', _secret);
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('ginie-email-nudge', '*/2 * * * *', 'select private.nudge_notifier()');
  END IF;
END $$;


-- Privileges: the outbox functions are for the notifier (service role) only.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;

DO $$
DECLARE
  _fn RECORD;
BEGIN
  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('claim_notification_emails', 'complete_notification_emails', 'unsubscribe_email_notifications')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', _fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', _fn.sig);
  END LOOP;
END $$;

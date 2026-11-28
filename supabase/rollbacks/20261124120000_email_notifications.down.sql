-- ROLLBACK for 20261124120000_email_notifications.sql
-- Drops the email outbox columns (and their delivery history) and the opt-out flag.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobname) FROM cron.job WHERE jobname = 'ginie-email-nudge';
  END IF;
END $$;

DROP TRIGGER IF EXISTS queue_notification_email ON public.notifications;
DROP FUNCTION IF EXISTS private.queue_notification_email();
DROP FUNCTION IF EXISTS private.email_policy(TEXT);
DROP FUNCTION IF EXISTS private.nudge_notifier();
DROP FUNCTION IF EXISTS public.claim_notification_emails(INTEGER);
DROP FUNCTION IF EXISTS public.complete_notification_emails(UUID[], JSONB);
DROP FUNCTION IF EXISTS public.unsubscribe_email_notifications(UUID);

DROP INDEX IF EXISTS public.idx_notifications_email_due;
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_email_state_check;
ALTER TABLE public.notifications
  DROP COLUMN IF EXISTS email_state,
  DROP COLUMN IF EXISTS email_attempts,
  DROP COLUMN IF EXISTS email_next_attempt_at,
  DROP COLUMN IF EXISTS email_claimed_at,
  DROP COLUMN IF EXISTS emailed_at,
  DROP COLUMN IF EXISTS email_error;

ALTER TABLE public.profiles DROP COLUMN IF EXISTS email_notifications;

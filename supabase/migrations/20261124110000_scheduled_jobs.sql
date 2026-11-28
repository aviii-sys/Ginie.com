-- =============================================================================
-- Ginie: scheduled jobs (pg_cron)
-- =============================================================================
--   ginie-daily-credits        18:30 UTC = midnight IST   grant_daily_credits()
--   ginie-prune-notifications  03:00 UTC                  read notifications > 90 days
--   ginie-prune-client-errors  03:15 UTC                  error reports > 30 days
--
-- The Privacy page promises these retention periods, so they are scheduled in
-- code rather than by hand. cron.schedule() with an existing name updates that
-- job, so re-running is safe. Skipped where pg_cron isn't installed (local tests).
--
-- Rollback: supabase/rollbacks/20261124110000_scheduled_jobs.down.sql
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('ginie-daily-credits', '30 18 * * *', 'select public.grant_daily_credits()');
    PERFORM cron.schedule('ginie-prune-notifications', '0 3 * * *', 'select public.prune_notifications()');
    PERFORM cron.schedule('ginie-prune-client-errors', '15 3 * * *', 'select public.prune_client_errors()');
  ELSE
    RAISE NOTICE 'pg_cron is not installed; scheduled jobs were not created';
  END IF;
END $$;

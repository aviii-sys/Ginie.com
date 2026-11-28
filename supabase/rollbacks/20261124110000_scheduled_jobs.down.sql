-- ROLLBACK for 20261124110000_scheduled_jobs.sql: removes Ginie's scheduled jobs.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobname)
       FROM cron.job
      WHERE jobname IN ('ginie-daily-credits', 'ginie-prune-notifications', 'ginie-prune-client-errors');
  END IF;
END $$;

-- =============================================================================
-- ROLLBACK for 20261124090000_production_hardening.sql
-- =============================================================================
-- Roll this back BEFORE rolling back 20261123120000 (newest first).
--
-- Data loss: drops the notifications, reports and client_errors tables and
-- the profiles.deleted_at column. Accounts already deleted stay anonymised.
-- 'opening_balance' ledger rows stay (the CHECK is re-added NOT VALID).
-- =============================================================================

DROP TRIGGER IF EXISTS rate_limit_jobs ON public.jobs;
DROP TRIGGER IF EXISTS rate_limit_bids ON public.bids;
DROP TRIGGER IF EXISTS rate_limit_messages ON public.messages;
DROP TRIGGER IF EXISTS rate_limit_verifications ON public.verifications;
DROP TRIGGER IF EXISTS notify_on_bid ON public.bids;
DROP TRIGGER IF EXISTS notify_on_job ON public.jobs;
DROP TRIGGER IF EXISTS notify_on_message ON public.messages;
DROP TRIGGER IF EXISTS notify_on_verification ON public.verifications;
DROP TRIGGER IF EXISTS notify_on_rating ON public.ratings;
DROP TRIGGER IF EXISTS notify_on_grant ON public.transactions;

DROP FUNCTION IF EXISTS public.mark_notifications_read(UUID[]);
DROP FUNCTION IF EXISTS public.prune_notifications();
DROP FUNCTION IF EXISTS public.submit_report(TEXT, UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_resolve_report(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.delete_my_account();
DROP FUNCTION IF EXISTS public.log_client_error(TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.prune_client_errors();
DROP FUNCTION IF EXISTS public.admin_reconcile_ledger();
DROP FUNCTION IF EXISTS public.admin_ledger_report();

DROP FUNCTION IF EXISTS private.rate_limit_jobs();
DROP FUNCTION IF EXISTS private.rate_limit_bids();
DROP FUNCTION IF EXISTS private.rate_limit_messages();
DROP FUNCTION IF EXISTS private.rate_limit_verifications();
DROP FUNCTION IF EXISTS private.too_many(TEXT);
DROP FUNCTION IF EXISTS private.notify_on_bid();
DROP FUNCTION IF EXISTS private.notify_on_job();
DROP FUNCTION IF EXISTS private.notify_on_message();
DROP FUNCTION IF EXISTS private.notify_on_verification();
DROP FUNCTION IF EXISTS private.notify_on_rating();
DROP FUNCTION IF EXISTS private.notify_on_grant();
DROP FUNCTION IF EXISTS private.notify(UUID, TEXT, TEXT, TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS private.first_name(UUID);

DROP TABLE IF EXISTS public.notifications;
DROP TABLE IF EXISTS public.reports;
DROP TABLE IF EXISTS public.client_errors;

-- Storage: restore the original bucket-wide read policies.
DROP POLICY IF EXISTS "Members read own public uploads" ON storage.objects;
CREATE POLICY "Avatar images are publicly accessible" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Portfolio images are publicly accessible" ON storage.objects FOR SELECT USING (bucket_id = 'portfolio');
CREATE POLICY "Job images are publicly accessible" ON storage.objects FOR SELECT USING (bucket_id = 'job-images');

ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_type_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_type_check CHECK (
  type IN (
    'credit_added', 'credit_deducted', 'escrow_hold', 'escrow_release',
    'escrow_refund', 'daily_bonus', 'refund', 'signup_bonus', 'admin_adjustment'
  )
) NOT VALID;

DROP INDEX IF EXISTS public.idx_jobs_poster_created;
DROP INDEX IF EXISTS public.idx_bids_helper_created;
DROP INDEX IF EXISTS public.idx_messages_sender_created;

ALTER TABLE public.profiles DROP COLUMN IF EXISTS deleted_at;

-- =============================================================================
-- ROLLBACK for 20261123120000_security_hardening_and_public_access.sql
-- =============================================================================
--
-- WARNING: running this re-opens every vulnerability the migration closed
-- (self-service credit edits, self-assigned admin, self-approved verification,
-- public reads of every profile and job). Use it only to recover from a failed
-- deploy, and re-apply the forward migration as soon as possible.
--
-- Run it in one transaction:
--   psql "$DATABASE_URL" --single-transaction -v ON_ERROR_STOP=1 -f <this file>
--
-- What is NOT undone, because undoing it would destroy data:
--   * the 'chat-images' bucket and any files in it (its policies are removed,
--     so the files stay private and unreachable through the API)
--   * ledger rows and role rows written while the migration was live
--
-- What IS dropped: the columns jobs.helper_marked_done_at, jobs.completed_at,
-- jobs.cancelled_at and transactions.job_id, along with their values.
-- =============================================================================


-- 1. Policies added or replaced by the migration ------------------------------

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Participants can view their jobs" ON public.jobs;
DROP POLICY IF EXISTS "Job poster and bidder can view bids" ON public.bids;
DROP POLICY IF EXISTS "Admins can view all bids" ON public.bids;
DROP POLICY IF EXISTS "Payer can view own escrow" ON public.escrow;
DROP POLICY IF EXISTS "Chat participants can view messages" ON public.messages;
DROP POLICY IF EXISTS "Chat participants can send messages" ON public.messages;
DROP POLICY IF EXISTS "Users can upload own aadhaar docs" ON storage.objects;
DROP POLICY IF EXISTS "Users can replace own aadhaar docs" ON storage.objects;
DROP POLICY IF EXISTS "Chat participants can upload chat images" ON storage.objects;
DROP POLICY IF EXISTS "Chat participants can view chat images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload job images" ON storage.objects;


-- 2. Views, triggers and functions added by the migration ---------------------

DROP VIEW IF EXISTS public.public_jobs;
DROP VIEW IF EXISTS public.public_profiles;

DROP TRIGGER IF EXISTS protect_profile_columns ON public.profiles;

DROP FUNCTION IF EXISTS public.post_job(TEXT, TEXT, TEXT, TEXT, TEXT, DOUBLE PRECISION, DOUBLE PRECISION, TIMESTAMPTZ, TEXT, INTEGER, TEXT[]);
DROP FUNCTION IF EXISTS public.place_bid(UUID, TEXT, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.select_helper(UUID, UUID);
DROP FUNCTION IF EXISTS public.mark_job_done(UUID);
DROP FUNCTION IF EXISTS public.confirm_completion(UUID);
DROP FUNCTION IF EXISTS public.cancel_job(UUID, TEXT);
DROP FUNCTION IF EXISTS public.submit_rating(UUID, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.submit_verification(TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_review_verification(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.admin_set_user_suspended(UUID, BOOLEAN);
DROP FUNCTION IF EXISTS public.admin_release_escrow(UUID);
DROP FUNCTION IF EXISTS public.admin_refund_escrow(UUID);
DROP FUNCTION IF EXISTS public.admin_grant_credits(UUID, INTEGER, TEXT);
DROP FUNCTION IF EXISTS public.admin_remove_job(UUID);
DROP FUNCTION IF EXISTS public.grant_daily_credits(INTEGER);
DROP FUNCTION IF EXISTS public.get_community_stats();
DROP FUNCTION IF EXISTS public.protect_profile_columns();
DROP FUNCTION IF EXISTS public.require_admin();
DROP FUNCTION IF EXISTS public.require_active_user();
DROP FUNCTION IF EXISTS public.is_admin();
DROP FUNCTION IF EXISTS public.is_active_user(UUID);
DROP FUNCTION IF EXISTS public.is_job_participant(UUID);
DROP FUNCTION IF EXISTS public.is_job_poster(UUID);
DROP FUNCTION IF EXISTS public.can_chat(UUID);
DROP FUNCTION IF EXISTS public.has_approved_verification(UUID);
DROP FUNCTION IF EXISTS public.try_uuid(TEXT);

DROP FUNCTION IF EXISTS private.release_held_escrow(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS private.refund_held_escrow(UUID, TEXT);
DROP FUNCTION IF EXISTS private.log_admin(UUID, TEXT, TEXT, TEXT, TEXT);
DROP SCHEMA IF EXISTS private;


-- 3. Original function bodies -------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.complete_job(_job_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _job RECORD;
  _escrow RECORD;
  _helper_balance INTEGER;
BEGIN
  SELECT * INTO _job FROM public.jobs WHERE id = _job_id;
  IF _job IS NULL THEN RAISE EXCEPTION 'Job not found'; END IF;
  IF _job.status != 'in_progress' THEN RAISE EXCEPTION 'Job not in progress'; END IF;
  IF _job.selected_helper_id IS NULL THEN RAISE EXCEPTION 'No helper assigned'; END IF;
  IF auth.uid() != _job.poster_id AND auth.uid() != _job.selected_helper_id THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO _escrow FROM public.escrow WHERE job_id = _job_id AND status = 'held' LIMIT 1;
  IF _escrow IS NOT NULL THEN
    UPDATE public.escrow SET status = 'released' WHERE id = _escrow.id;
    SELECT credits_balance INTO _helper_balance FROM public.profiles WHERE user_id = _job.selected_helper_id;
    UPDATE public.profiles SET credits_balance = credits_balance + _escrow.amount WHERE user_id = _job.selected_helper_id;
    INSERT INTO public.transactions (user_id, type, amount, description, balance_after)
    VALUES (_job.selected_helper_id, 'credit_added', _escrow.amount, 'Payment for job: ' || _job.title, _helper_balance + _escrow.amount);
  END IF;

  UPDATE public.jobs SET status = 'completed' WHERE id = _job_id;
  UPDATE public.profiles SET completed_jobs = completed_jobs + 1 WHERE user_id IN (_job.poster_id, _job.selected_helper_id);
END;
$$;


-- 4. Original policies ----------------------------------------------------------

CREATE POLICY "Users can view all profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can update all profiles" ON public.profiles FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can insert own role" ON public.user_roles FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can insert own transactions" ON public.transactions FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Anyone can view open jobs" ON public.jobs FOR SELECT USING (true);
CREATE POLICY "Posters can create jobs" ON public.jobs FOR INSERT WITH CHECK (auth.uid() = poster_id);
CREATE POLICY "Posters can update own jobs" ON public.jobs FOR UPDATE
  USING (auth.uid() = poster_id OR auth.uid() = selected_helper_id);
CREATE POLICY "Admins can update all jobs" ON public.jobs FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete jobs" ON public.jobs FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Job poster and bidder can view bids" ON public.bids FOR SELECT USING (
  auth.uid() = helper_id OR
  auth.uid() IN (SELECT poster_id FROM public.jobs WHERE id = job_id)
);
CREATE POLICY "Helpers can create bids" ON public.bids FOR INSERT WITH CHECK (auth.uid() = helper_id);
CREATE POLICY "Bid updates by poster or helper" ON public.bids FOR UPDATE USING (
  auth.uid() = helper_id OR
  auth.uid() IN (SELECT poster_id FROM public.jobs WHERE id = job_id)
);

CREATE POLICY "Payer can view own escrow" ON public.escrow FOR SELECT USING (
  auth.uid() = payer_id OR
  auth.uid() IN (SELECT selected_helper_id FROM public.jobs WHERE id = job_id)
);
CREATE POLICY "Payer can create escrow" ON public.escrow FOR INSERT WITH CHECK (auth.uid() = payer_id);
CREATE POLICY "System can update escrow" ON public.escrow FOR UPDATE USING (auth.uid() = payer_id);
CREATE POLICY "Admins can update all escrow" ON public.escrow FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Chat participants can view messages" ON public.messages FOR SELECT USING (
  auth.uid() IN (
    SELECT poster_id FROM public.jobs WHERE id = job_id
    UNION
    SELECT selected_helper_id FROM public.jobs WHERE id = job_id AND selected_helper_id IS NOT NULL
  )
);
CREATE POLICY "Chat participants can send messages" ON public.messages FOR INSERT WITH CHECK (
  auth.uid() = sender_id AND
  auth.uid() IN (
    SELECT poster_id FROM public.jobs WHERE id = job_id
    UNION
    SELECT selected_helper_id FROM public.jobs WHERE id = job_id AND selected_helper_id IS NOT NULL
  )
);

CREATE POLICY "Participants can rate" ON public.ratings FOR INSERT WITH CHECK (auth.uid() = rater_id);

CREATE POLICY "Admins can insert logs" ON public.admin_logs FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can insert own verification" ON public.verifications FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own verification" ON public.verifications FOR UPDATE TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Admins can update all verifications" ON public.verifications FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can upload own aadhaar docs" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'aadhaar-docs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Authenticated users can upload job images" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'job-images' AND auth.uid()::text = (storage.foldername(name))[1]);


-- 5. Supabase's default privileges ---------------------------------------------

GRANT ALL ON public.profiles, public.user_roles, public.transactions, public.jobs, public.bids,
  public.escrow, public.messages, public.ratings, public.admin_logs, public.verifications
  TO anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role(UUID) TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_job(UUID) TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_avg_rating() TO PUBLIC, anon, authenticated;


-- 6. Constraints, indexes and columns ------------------------------------------

ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_type_check;
-- NOT VALID: rows written while the migration was live may use newer types.
ALTER TABLE public.transactions ADD CONSTRAINT transactions_type_check
  CHECK (type IN ('credit_added', 'credit_deducted', 'escrow_hold', 'escrow_release')) NOT VALID;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_credits_balance_nonnegative;
ALTER TABLE public.verifications DROP CONSTRAINT IF EXISTS verifications_status_check;

DROP INDEX IF EXISTS public.idx_jobs_selected_helper_id;
DROP INDEX IF EXISTS public.idx_jobs_created_at;
DROP INDEX IF EXISTS public.idx_escrow_status;

ALTER TABLE public.transactions DROP COLUMN IF EXISTS job_id;
ALTER TABLE public.jobs
  DROP COLUMN IF EXISTS helper_marked_done_at,
  DROP COLUMN IF EXISTS completed_at,
  DROP COLUMN IF EXISTS cancelled_at;

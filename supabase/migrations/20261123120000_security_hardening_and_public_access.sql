-- =============================================================================
-- Ginie: security hardening, trusted credit operations, guest-safe read model
-- =============================================================================
--
-- What this migration changes
--   1. The browser can no longer write credits, ratings, job counts,
--      suspension flags, roles, escrow, the ledger, bids, ratings,
--      verification status or job state. Those change only through the
--      SECURITY DEFINER functions below, which check who is calling.
--   2. "Everyone can read every profile and job row" is replaced by two
--      read-only views, public_profiles and public_jobs. They expose public
--      columns only and round coordinates to 2 decimal places (~1 km).
--   3. Trusted operations: post_job, place_bid, select_helper, mark_job_done,
--      confirm_completion, cancel_job, submit_rating, submit_verification,
--      admin_* functions and grant_daily_credits.
--   4. The signup trigger assigns the default role (never admin) and records
--      the signup bonus in the ledger.
--   5. Chat images move to a private bucket readable only by the two people
--      in the job.
--
-- Data safety
--   Additive. No existing rows are deleted or rewritten. New CHECK
--   constraints are NOT VALID, so legacy rows never block the migration;
--   they are enforced for every new write.
--
-- Rollback
--   supabase/rollbacks/20261123120000_security_hardening_and_public_access.down.sql
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 0. Schema additions (additive only)
-- -----------------------------------------------------------------------------

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS helper_marked_done_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS job_id UUID REFERENCES public.jobs(id) ON DELETE SET NULL;

-- The original CHECK only allowed four types, so 'daily_bonus' and 'refund'
-- inserts failed silently. Widen it to every type the app writes.
ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_type_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_type_check CHECK (
  type IN (
    'credit_added', 'credit_deducted', 'escrow_hold', 'escrow_release',
    'escrow_refund', 'daily_bonus', 'refund', 'signup_bonus', 'admin_adjustment'
  )
) NOT VALID;

DO $$
BEGIN
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_credits_balance_nonnegative CHECK (credits_balance >= 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.verifications
    ADD CONSTRAINT verifications_status_check CHECK (status IN ('pending', 'approved', 'rejected')) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_transactions_job_id ON public.transactions(job_id);
CREATE INDEX IF NOT EXISTS idx_jobs_selected_helper_id ON public.jobs(selected_helper_id);
CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON public.jobs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_escrow_status ON public.escrow(job_id, status);


-- -----------------------------------------------------------------------------
-- 1. Read-only helper functions used by policies and RPCs
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_active_user(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE user_id = _user_id AND NOT is_deleted
  )
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin')
$$;

CREATE OR REPLACE FUNCTION public.is_job_participant(_job_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.jobs
    WHERE id = _job_id
      AND auth.uid() IS NOT NULL
      AND (poster_id = auth.uid() OR selected_helper_id = auth.uid())
  )
$$;

CREATE OR REPLACE FUNCTION public.is_job_poster(_job_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.jobs
    WHERE id = _job_id AND auth.uid() IS NOT NULL AND poster_id = auth.uid()
  )
$$;

-- Chat is open once a helper has been chosen.
CREATE OR REPLACE FUNCTION public.can_chat(_job_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.jobs
    WHERE id = _job_id
      AND auth.uid() IS NOT NULL
      AND selected_helper_id IS NOT NULL
      AND status IN ('in_progress', 'completed')
      AND (poster_id = auth.uid() OR selected_helper_id = auth.uid())
  )
$$;

CREATE OR REPLACE FUNCTION public.has_approved_verification(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.verifications WHERE user_id = _user_id AND status = 'approved'
  )
$$;

-- Storage paths are user-controlled text; never let a bad cast raise inside a policy.
CREATE OR REPLACE FUNCTION public.try_uuid(_value TEXT)
RETURNS UUID
LANGUAGE plpgsql IMMUTABLE
AS $$
BEGIN
  RETURN _value::uuid;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;

-- Raises unless the caller is signed in and not suspended. Returns auth.uid().
CREATE OR REPLACE FUNCTION public.require_active_user()
RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to continue' USING ERRCODE = '28000';
  END IF;
  IF NOT public.is_active_user(_uid) THEN
    RAISE EXCEPTION 'Your account is suspended' USING ERRCODE = '42501';
  END IF;
  RETURN _uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.require_admin()
RETURNS UUID
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
BEGIN
  IF NOT public.has_role(_uid, 'admin') THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  RETURN _uid;
END;
$$;


-- -----------------------------------------------------------------------------
-- 2. Internal credit primitives (private schema, never exposed over the API)
--    Callers must already hold a FOR UPDATE lock on the job row.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.release_held_escrow(_job_id UUID, _helper_id UUID, _note TEXT)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _e RECORD;
  _balance INTEGER;
  _total INTEGER := 0;
BEGIN
  FOR _e IN
    SELECT * FROM public.escrow WHERE job_id = _job_id AND status = 'held' ORDER BY created_at FOR UPDATE
  LOOP
    UPDATE public.escrow SET status = 'released' WHERE id = _e.id;

    UPDATE public.profiles
       SET credits_balance = credits_balance + _e.amount
     WHERE user_id = _helper_id
    RETURNING credits_balance INTO _balance;

    IF _balance IS NULL THEN
      RAISE EXCEPTION 'Helper profile not found';
    END IF;

    INSERT INTO public.transactions (user_id, type, amount, description, balance_after, job_id)
    VALUES (_helper_id, 'credit_added', _e.amount, _note, _balance, _job_id);

    _total := _total + _e.amount;
  END LOOP;
  RETURN _total;
END;
$$;

CREATE OR REPLACE FUNCTION private.refund_held_escrow(_job_id UUID, _note TEXT)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _e RECORD;
  _balance INTEGER;
  _total INTEGER := 0;
BEGIN
  FOR _e IN
    SELECT * FROM public.escrow WHERE job_id = _job_id AND status = 'held' ORDER BY created_at FOR UPDATE
  LOOP
    UPDATE public.escrow SET status = 'refunded' WHERE id = _e.id;

    UPDATE public.profiles
       SET credits_balance = credits_balance + _e.amount
     WHERE user_id = _e.payer_id
    RETURNING credits_balance INTO _balance;

    IF _balance IS NULL THEN
      RAISE EXCEPTION 'Payer profile not found';
    END IF;

    INSERT INTO public.transactions (user_id, type, amount, description, balance_after, job_id)
    VALUES (_e.payer_id, 'escrow_refund', _e.amount, _note, _balance, _job_id);

    _total := _total + _e.amount;
  END LOOP;
  RETURN _total;
END;
$$;

CREATE OR REPLACE FUNCTION private.log_admin(_admin_id UUID, _action TEXT, _target_type TEXT, _target_id TEXT, _details TEXT)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  INSERT INTO public.admin_logs (admin_id, action, target_type, target_id, details)
  VALUES (_admin_id, _action, _target_type, _target_id, coalesce(_details, ''));
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;


-- -----------------------------------------------------------------------------
-- 3. Signup: default role + ledger entry for the signup bonus
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _requested TEXT := NEW.raw_user_meta_data->>'role';
  _role public.app_role;
  _balance INTEGER;
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data->>'full_name', ''), 100))
  ON CONFLICT (user_id) DO NOTHING
  RETURNING credits_balance INTO _balance;

  IF _balance IS NOT NULL AND _balance > 0 THEN
    INSERT INTO public.transactions (user_id, type, amount, description, balance_after)
    VALUES (NEW.id, 'signup_bonus', _balance, 'Welcome to Ginie', _balance);
  END IF;

  -- Only the two community roles can be requested. 'admin' is never assignable here.
  _role := CASE WHEN _requested IN ('help_seeker', 'helper')
                THEN _requested::public.app_role
                ELSE 'help_seeker'::public.app_role END;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, _role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;


-- -----------------------------------------------------------------------------
-- 4. Profiles: own-row access, protected columns, no client inserts
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;

CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND NOT is_deleted)
  WITH CHECK (auth.uid() = user_id);

-- "Admins can view all profiles" from 20260301051628 stays.

REVOKE ALL ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (
  full_name, bio, avatar_url, skills, qualifications, categories, experience_level,
  location, portfolio_images, location_lat, location_lng, is_available, work_radius_km
) ON public.profiles TO authenticated;

-- Defence in depth: even if a future migration re-grants UPDATE on every
-- column, API roles still cannot change these fields.
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND (
       NEW.credits_balance IS DISTINCT FROM OLD.credits_balance
    OR NEW.rating IS DISTINCT FROM OLD.rating
    OR NEW.completed_jobs IS DISTINCT FROM OLD.completed_jobs
    OR NEW.is_deleted IS DISTINCT FROM OLD.is_deleted
    OR NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.id IS DISTINCT FROM OLD.id
    OR NEW.created_at IS DISTINCT FROM OLD.created_at
  ) THEN
    RAISE EXCEPTION 'This profile field can only be changed by Ginie' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_columns ON public.profiles;
CREATE TRIGGER protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();


-- -----------------------------------------------------------------------------
-- 5. Roles: nobody can grant themselves a role from the client
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users can insert own role" ON public.user_roles;
REVOKE ALL ON public.user_roles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_roles TO authenticated;


-- -----------------------------------------------------------------------------
-- 6. Jobs: participants read the base row; everyone else uses public_jobs
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Anyone can view open jobs" ON public.jobs;
DROP POLICY IF EXISTS "Posters can create jobs" ON public.jobs;
DROP POLICY IF EXISTS "Posters can update own jobs" ON public.jobs;
DROP POLICY IF EXISTS "Admins can update all jobs" ON public.jobs;
DROP POLICY IF EXISTS "Admins can delete jobs" ON public.jobs;
DROP POLICY IF EXISTS "Participants can view their jobs" ON public.jobs;

CREATE POLICY "Participants can view their jobs" ON public.jobs
  FOR SELECT TO authenticated
  USING (auth.uid() = poster_id OR auth.uid() = selected_helper_id);

-- "Admins can view all jobs" stays. Admin writes go through admin_* functions.

REVOKE ALL ON public.jobs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.jobs TO authenticated;


-- -----------------------------------------------------------------------------
-- 7. Bids: read by the bidder and the poster; written only by RPCs
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Job poster and bidder can view bids" ON public.bids;
DROP POLICY IF EXISTS "Helpers can create bids" ON public.bids;
DROP POLICY IF EXISTS "Bid updates by poster or helper" ON public.bids;
DROP POLICY IF EXISTS "Admins can view all bids" ON public.bids;

CREATE POLICY "Job poster and bidder can view bids" ON public.bids
  FOR SELECT TO authenticated
  USING (auth.uid() = helper_id OR public.is_job_poster(job_id));

CREATE POLICY "Admins can view all bids" ON public.bids
  FOR SELECT TO authenticated
  USING (public.is_admin());

REVOKE ALL ON public.bids FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.bids TO authenticated;


-- -----------------------------------------------------------------------------
-- 8. Escrow and ledger: read-only from the client
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Payer can create escrow" ON public.escrow;
DROP POLICY IF EXISTS "System can update escrow" ON public.escrow;
DROP POLICY IF EXISTS "Admins can update all escrow" ON public.escrow;
DROP POLICY IF EXISTS "Payer can view own escrow" ON public.escrow;

CREATE POLICY "Payer can view own escrow" ON public.escrow
  FOR SELECT TO authenticated
  USING (auth.uid() = payer_id OR public.is_job_participant(job_id));

REVOKE ALL ON public.escrow FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.escrow TO authenticated;

DROP POLICY IF EXISTS "Users can insert own transactions" ON public.transactions;
REVOKE ALL ON public.transactions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.transactions TO authenticated;


-- -----------------------------------------------------------------------------
-- 9. Messages: participants only, active accounts only, own image paths only
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Chat participants can view messages" ON public.messages;
DROP POLICY IF EXISTS "Chat participants can send messages" ON public.messages;

CREATE POLICY "Chat participants can view messages" ON public.messages
  FOR SELECT TO authenticated
  USING (public.is_job_participant(job_id));

CREATE POLICY "Chat participants can send messages" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND public.can_chat(job_id)
    AND public.is_active_user(auth.uid())
    AND char_length(content) <= 4000
    AND (image_url IS NULL OR image_url LIKE (job_id::text || '/' || auth.uid()::text || '/%'))
  );

REVOKE ALL ON public.messages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.messages TO authenticated;


-- -----------------------------------------------------------------------------
-- 10. Ratings: public to read, written only by submit_rating
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Participants can rate" ON public.ratings;
-- "Anyone can view ratings" stays (reviews are public by design).

REVOKE ALL ON public.ratings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ratings TO anon, authenticated;


-- -----------------------------------------------------------------------------
-- 11. Verifications: users read their own; writes only through RPCs
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Users can insert own verification" ON public.verifications;
DROP POLICY IF EXISTS "Users can update own verification" ON public.verifications;
DROP POLICY IF EXISTS "Admins can update all verifications" ON public.verifications;
-- "Users can view own verification" and "Admins can view all verifications" stay.

REVOKE ALL ON public.verifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.verifications TO authenticated;


-- -----------------------------------------------------------------------------
-- 12. Admin logs: written only by admin_* functions, so they can be trusted
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Admins can insert logs" ON public.admin_logs;
REVOKE ALL ON public.admin_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_logs TO authenticated;


-- -----------------------------------------------------------------------------
-- 13. Storage
-- -----------------------------------------------------------------------------

-- Aadhaar documents: own folder only, and frozen once approved.
DROP POLICY IF EXISTS "Users can upload own aadhaar docs" ON storage.objects;
DROP POLICY IF EXISTS "Users can replace own aadhaar docs" ON storage.objects;

CREATE POLICY "Users can upload own aadhaar docs" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'aadhaar-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_active_user(auth.uid())
    AND NOT public.has_approved_verification(auth.uid())
  );

-- Needed for resubmission: the client uploads with upsert, which requires UPDATE.
CREATE POLICY "Users can replace own aadhaar docs" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'aadhaar-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND NOT public.has_approved_verification(auth.uid())
  )
  WITH CHECK (
    bucket_id = 'aadhaar-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND NOT public.has_approved_verification(auth.uid())
  );

-- Chat images: a private bucket. Path = <job_id>/<sender_id>/<file>.
INSERT INTO storage.buckets (id, name, public)
VALUES ('chat-images', 'chat-images', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Chat participants can upload chat images" ON storage.objects;
DROP POLICY IF EXISTS "Chat participants can view chat images" ON storage.objects;

CREATE POLICY "Chat participants can upload chat images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chat-images'
    AND (storage.foldername(name))[2] = auth.uid()::text
    AND public.can_chat(public.try_uuid((storage.foldername(name))[1]))
    AND public.is_active_user(auth.uid())
  );

CREATE POLICY "Chat participants can view chat images" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'chat-images'
    AND public.is_job_participant(public.try_uuid((storage.foldername(name))[1]))
  );

-- Job images: uploads from active accounts only.
DROP POLICY IF EXISTS "Authenticated users can upload job images" ON storage.objects;
CREATE POLICY "Authenticated users can upload job images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'job-images'
    AND auth.uid()::text = (storage.foldername(name))[1]
    AND public.is_active_user(auth.uid())
  );


-- -----------------------------------------------------------------------------
-- 14. Public read model for guests (and for viewing other members)
--
-- These views run with the owner's privileges so they can read past RLS, which
-- is why each one lists its columns explicitly. Postgres treats simple views
-- as updatable, so every privilege except SELECT is revoked below.
-- -----------------------------------------------------------------------------

DROP VIEW IF EXISTS public.public_jobs;
DROP VIEW IF EXISTS public.public_profiles;

CREATE VIEW public.public_profiles WITH (security_barrier = true) AS
SELECT
  p.user_id,
  p.full_name,
  p.avatar_url,
  p.bio,
  p.skills,
  p.qualifications,
  p.categories,
  p.experience_level,
  p.location AS neighbourhood,
  p.portfolio_images,
  p.rating,
  p.completed_jobs,
  p.is_available,
  p.work_radius_km,
  CASE WHEN p.is_available THEN round(p.location_lat::numeric, 2)::double precision END AS approx_lat,
  CASE WHEN p.is_available THEN round(p.location_lng::numeric, 2)::double precision END AS approx_lng,
  EXISTS (
    SELECT 1 FROM public.verifications v WHERE v.user_id = p.user_id AND v.status = 'approved'
  ) AS is_verified,
  (SELECT count(*) FROM public.ratings r WHERE r.rated_id = p.user_id)::integer AS rating_count,
  p.created_at
FROM public.profiles p
WHERE NOT p.is_deleted;

CREATE VIEW public.public_jobs WITH (security_barrier = true) AS
SELECT
  j.id,
  j.poster_id,
  j.title,
  j.description,
  j.category,
  j.subcategory,
  j.location_text,
  round(j.location_lat::numeric, 2)::double precision AS approx_lat,
  round(j.location_lng::numeric, 2)::double precision AS approx_lng,
  j.date_time,
  j.urgency,
  j.credit_reward,
  j.images,
  j.status,
  j.created_at,
  j.updated_at,
  (SELECT count(*) FROM public.bids b WHERE b.job_id = j.id)::integer AS bid_count,
  p.full_name AS poster_name,
  p.avatar_url AS poster_avatar_url,
  p.rating AS poster_rating,
  EXISTS (
    SELECT 1 FROM public.verifications v WHERE v.user_id = j.poster_id AND v.status = 'approved'
  ) AS poster_verified
FROM public.jobs j
JOIN public.profiles p ON p.user_id = j.poster_id AND NOT p.is_deleted
WHERE j.status <> 'cancelled';

REVOKE ALL ON public.public_profiles, public.public_jobs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_profiles, public.public_jobs TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_community_stats()
RETURNS JSON
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT json_build_object(
    'open_jobs',      (SELECT count(*) FROM public.jobs j JOIN public.profiles p ON p.user_id = j.poster_id AND NOT p.is_deleted WHERE j.status = 'open'),
    'completed_jobs', (SELECT count(*) FROM public.jobs WHERE status = 'completed'),
    'members',        (SELECT count(*) FROM public.profiles WHERE NOT is_deleted),
    'available_helpers', (SELECT count(*) FROM public.profiles WHERE NOT is_deleted AND is_available),
    'credits_exchanged', (SELECT coalesce(sum(amount), 0) FROM public.escrow WHERE status = 'released')
  )
$$;


-- -----------------------------------------------------------------------------
-- 15. Trusted operations
-- -----------------------------------------------------------------------------

-- Posts a job and holds its reward in escrow, atomically.
CREATE OR REPLACE FUNCTION public.post_job(
  _title TEXT,
  _description TEXT,
  _category TEXT,
  _subcategory TEXT DEFAULT '',
  _location_text TEXT DEFAULT '',
  _approx_lat DOUBLE PRECISION DEFAULT NULL,
  _approx_lng DOUBLE PRECISION DEFAULT NULL,
  _date_time TIMESTAMPTZ DEFAULT NULL,
  _urgency TEXT DEFAULT 'normal',
  _credit_reward INTEGER DEFAULT NULL,
  _images TEXT[] DEFAULT '{}'
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
  _title_clean TEXT := btrim(coalesce(_title, ''));
  _category_clean TEXT := btrim(coalesce(_category, ''));
  _balance INTEGER;
  _job_id UUID;
  _img TEXT;
BEGIN
  IF char_length(_title_clean) < 3 OR char_length(_title_clean) > 120 THEN
    RAISE EXCEPTION 'Title must be between 3 and 120 characters' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(_description, '')) > 4000 THEN
    RAISE EXCEPTION 'Description must be 4000 characters or fewer' USING ERRCODE = '22023';
  END IF;
  IF _category_clean = '' OR char_length(_category_clean) > 120 THEN
    RAISE EXCEPTION 'Please choose a category' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(_subcategory, '')) > 120 OR char_length(coalesce(_location_text, '')) > 120 THEN
    RAISE EXCEPTION 'Subcategory and area must be 120 characters or fewer' USING ERRCODE = '22023';
  END IF;
  IF coalesce(_urgency, '') NOT IN ('low', 'normal', 'high', 'urgent') THEN
    RAISE EXCEPTION 'Invalid urgency' USING ERRCODE = '22023';
  END IF;
  IF _credit_reward IS NULL OR _credit_reward < 1 OR _credit_reward > 20 THEN
    RAISE EXCEPTION 'Credit reward must be between 1 and 20' USING ERRCODE = '22023';
  END IF;
  IF (_approx_lat IS NULL) <> (_approx_lng IS NULL)
     OR (_approx_lat IS NOT NULL AND (_approx_lat < -90 OR _approx_lat > 90 OR _approx_lng < -180 OR _approx_lng > 180)) THEN
    RAISE EXCEPTION 'Invalid location' USING ERRCODE = '22023';
  END IF;
  IF coalesce(array_length(_images, 1), 0) > 6 THEN
    RAISE EXCEPTION 'You can attach up to 6 images' USING ERRCODE = '22023';
  END IF;
  FOREACH _img IN ARRAY coalesce(_images, '{}'::text[]) LOOP
    IF _img !~ ('^https://[^/]+/storage/v1/object/public/job-images/' || _uid::text || '/[A-Za-z0-9._-]+$') THEN
      RAISE EXCEPTION 'Images must be uploaded through Ginie' USING ERRCODE = '22023';
    END IF;
  END LOOP;

  -- Lock the payer's balance row for the rest of the transaction.
  SELECT credits_balance INTO _balance FROM public.profiles WHERE user_id = _uid FOR UPDATE;
  IF _balance < _credit_reward THEN
    RAISE EXCEPTION 'Not enough credits: you have %, this job needs %', _balance, _credit_reward
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.jobs (
    poster_id, title, description, category, subcategory, location_text,
    location_lat, location_lng, date_time, urgency, credit_reward, images
  ) VALUES (
    _uid, _title_clean, btrim(coalesce(_description, '')), _category_clean,
    btrim(coalesce(_subcategory, '')), btrim(coalesce(_location_text, '')),
    -- Only an approximate point is ever stored for a job.
    round(_approx_lat::numeric, 2)::double precision,
    round(_approx_lng::numeric, 2)::double precision,
    _date_time, _urgency, _credit_reward, coalesce(_images, '{}')
  )
  RETURNING id INTO _job_id;

  UPDATE public.profiles
     SET credits_balance = credits_balance - _credit_reward
   WHERE user_id = _uid
  RETURNING credits_balance INTO _balance;

  INSERT INTO public.escrow (job_id, payer_id, amount, status)
  VALUES (_job_id, _uid, _credit_reward, 'held');

  INSERT INTO public.transactions (user_id, type, amount, description, balance_after, job_id)
  VALUES (_uid, 'escrow_hold', _credit_reward, 'Credits held for: ' || _title_clean, _balance, _job_id);

  RETURN _job_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.place_bid(
  _job_id UUID,
  _message TEXT,
  _suggested_credits INTEGER DEFAULT NULL,
  _timeline TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
  _job RECORD;
  _bid_id UUID;
BEGIN
  SELECT * INTO _job FROM public.jobs WHERE id = _job_id FOR SHARE;
  IF NOT FOUND OR NOT public.is_active_user(_job.poster_id) THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;
  IF _job.status <> 'open' THEN
    RAISE EXCEPTION 'This job is no longer accepting offers' USING ERRCODE = 'P0001';
  END IF;
  IF _job.poster_id = _uid THEN
    RAISE EXCEPTION 'You cannot offer to help with your own job' USING ERRCODE = 'P0001';
  END IF;
  IF char_length(btrim(coalesce(_message, ''))) < 1 OR char_length(_message) > 1000 THEN
    RAISE EXCEPTION 'Your message must be between 1 and 1000 characters' USING ERRCODE = '22023';
  END IF;
  IF _suggested_credits IS NOT NULL AND (_suggested_credits < 1 OR _suggested_credits > 20) THEN
    RAISE EXCEPTION 'Suggested credits must be between 1 and 20' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(_timeline, '')) > 100 THEN
    RAISE EXCEPTION 'Timeline must be 100 characters or fewer' USING ERRCODE = '22023';
  END IF;

  BEGIN
    INSERT INTO public.bids (job_id, helper_id, message, suggested_credits, timeline)
    VALUES (_job_id, _uid, btrim(_message), _suggested_credits, nullif(btrim(coalesce(_timeline, '')), ''))
    RETURNING id INTO _bid_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'You have already offered to help with this job' USING ERRCODE = 'P0001';
  END;

  RETURN _bid_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.select_helper(_job_id UUID, _bid_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
  _job RECORD;
  _bid RECORD;
BEGIN
  SELECT * INTO _job FROM public.jobs WHERE id = _job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;
  IF _job.poster_id <> _uid THEN
    RAISE EXCEPTION 'Only the person who posted this job can choose a helper' USING ERRCODE = '42501';
  END IF;
  IF _job.status <> 'open' THEN
    RAISE EXCEPTION 'A helper has already been chosen, or this job is closed' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO _bid FROM public.bids WHERE id = _bid_id AND job_id = _job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Offer not found' USING ERRCODE = 'P0002';
  END IF;
  IF _bid.status <> 'pending' THEN
    RAISE EXCEPTION 'This offer is no longer available' USING ERRCODE = 'P0001';
  END IF;
  IF NOT public.is_active_user(_bid.helper_id) THEN
    RAISE EXCEPTION 'This helper is no longer available' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.jobs SET status = 'in_progress', selected_helper_id = _bid.helper_id WHERE id = _job_id;
  UPDATE public.bids SET status = 'accepted' WHERE id = _bid_id;
  UPDATE public.bids SET status = 'rejected' WHERE job_id = _job_id AND id <> _bid_id AND status = 'pending';
END;
$$;

-- The helper says the work is done. This never moves credits.
CREATE OR REPLACE FUNCTION public.mark_job_done(_job_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
  _job RECORD;
BEGIN
  SELECT * INTO _job FROM public.jobs WHERE id = _job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;
  IF _job.selected_helper_id IS DISTINCT FROM _uid THEN
    RAISE EXCEPTION 'Only the chosen helper can mark this job as done' USING ERRCODE = '42501';
  END IF;
  IF _job.status <> 'in_progress' THEN
    RAISE EXCEPTION 'Only jobs in progress can be marked as done' USING ERRCODE = 'P0001';
  END IF;
  IF _job.helper_marked_done_at IS NULL THEN
    UPDATE public.jobs SET helper_marked_done_at = now() WHERE id = _job_id;
    INSERT INTO public.messages (job_id, sender_id, content)
    VALUES (_job_id, _uid, 'I''ve marked this job as done. Please confirm when you''re happy with it.');
  END IF;
END;
$$;

-- Only the poster can release payment. Locks the job row so it pays exactly once.
CREATE OR REPLACE FUNCTION public.confirm_completion(_job_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
  _job RECORD;
  _paid INTEGER;
BEGIN
  SELECT * INTO _job FROM public.jobs WHERE id = _job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;
  IF _job.poster_id <> _uid THEN
    RAISE EXCEPTION 'Only the person who posted this job can confirm it is complete' USING ERRCODE = '42501';
  END IF;
  IF _job.status = 'completed' THEN
    RAISE EXCEPTION 'This job is already complete' USING ERRCODE = 'P0001';
  END IF;
  IF _job.status <> 'in_progress' OR _job.selected_helper_id IS NULL THEN
    RAISE EXCEPTION 'Only jobs in progress can be completed' USING ERRCODE = 'P0001';
  END IF;

  _paid := private.release_held_escrow(_job_id, _job.selected_helper_id, 'Payment for job: ' || _job.title);

  UPDATE public.jobs SET status = 'completed', completed_at = now() WHERE id = _job_id;
  UPDATE public.profiles
     SET completed_jobs = completed_jobs + 1
   WHERE user_id IN (_job.poster_id, _job.selected_helper_id);

  RETURN _paid;
END;
$$;

-- Kept for old clients. It now has the same rules as confirm_completion, so
-- a helper can no longer pay themselves by calling it.
CREATE OR REPLACE FUNCTION public.complete_job(_job_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM public.confirm_completion(_job_id);
END;
$$;

-- Poster: only before a helper is chosen. Admin: any open or in-progress job.
CREATE OR REPLACE FUNCTION public.cancel_job(_job_id UUID, _reason TEXT DEFAULT '')
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
  _is_admin BOOLEAN := public.has_role(_uid, 'admin');
  _job RECORD;
  _refunded INTEGER;
BEGIN
  SELECT * INTO _job FROM public.jobs WHERE id = _job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;
  IF _job.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'This job is already closed' USING ERRCODE = 'P0001';
  END IF;

  IF _job.poster_id = _uid AND NOT _is_admin THEN
    IF _job.status <> 'open' THEN
      RAISE EXCEPTION 'A job can only be cancelled before a helper is chosen. Please contact an admin.'
        USING ERRCODE = 'P0001';
    END IF;
  ELSIF NOT _is_admin THEN
    RAISE EXCEPTION 'Only the person who posted this job can cancel it' USING ERRCODE = '42501';
  END IF;

  _refunded := private.refund_held_escrow(_job_id, 'Refund for cancelled job: ' || _job.title);

  UPDATE public.jobs SET status = 'cancelled', cancelled_at = now() WHERE id = _job_id;
  UPDATE public.bids SET status = 'rejected' WHERE job_id = _job_id AND status = 'pending';

  IF _job.poster_id <> _uid THEN
    PERFORM private.log_admin(_uid, 'cancel_job', 'job', _job_id::text,
      format('Cancelled "%s" and refunded %s credits. %s', _job.title, _refunded, coalesce(_reason, '')));
  END IF;

  RETURN _refunded;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_rating(_job_id UUID, _stars INTEGER, _review TEXT DEFAULT '')
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
  _job RECORD;
  _rated UUID;
BEGIN
  SELECT * INTO _job FROM public.jobs WHERE id = _job_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;
  IF _uid = _job.poster_id THEN
    _rated := _job.selected_helper_id;
  ELSIF _uid = _job.selected_helper_id THEN
    _rated := _job.poster_id;
  ELSE
    RAISE EXCEPTION 'Only the two people involved in this job can rate it' USING ERRCODE = '42501';
  END IF;
  IF _job.status <> 'completed' OR _rated IS NULL THEN
    RAISE EXCEPTION 'You can leave a rating once the job is complete' USING ERRCODE = 'P0001';
  END IF;
  IF _stars IS NULL OR _stars < 1 OR _stars > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5 stars' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(_review, '')) > 1000 THEN
    RAISE EXCEPTION 'Review must be 1000 characters or fewer' USING ERRCODE = '22023';
  END IF;

  BEGIN
    INSERT INTO public.ratings (job_id, rater_id, rated_id, stars, review)
    VALUES (_job_id, _uid, _rated, _stars, btrim(coalesce(_review, '')));
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'You have already rated this job' USING ERRCODE = 'P0001';
  END;
END;
$$;

-- Only the last four digits ever reach the database. Paths must be in the
-- caller's own folder of the private aadhaar-docs bucket.
CREATE OR REPLACE FUNCTION public.submit_verification(
  _aadhaar_name TEXT,
  _aadhaar_last4 TEXT,
  _front_path TEXT,
  _back_path TEXT
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
  _path_pattern TEXT := '^' || _uid::text || '/[A-Za-z0-9._-]+$';
  _existing RECORD;
BEGIN
  IF char_length(btrim(coalesce(_aadhaar_name, ''))) < 2 OR char_length(_aadhaar_name) > 100 THEN
    RAISE EXCEPTION 'Please enter your name as it appears on the card' USING ERRCODE = '22023';
  END IF;
  IF coalesce(_aadhaar_last4, '') !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Invalid Aadhaar number' USING ERRCODE = '22023';
  END IF;
  IF coalesce(_front_path, '') !~ _path_pattern OR coalesce(_back_path, '') !~ _path_pattern THEN
    RAISE EXCEPTION 'Documents must be uploaded through Ginie' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO _existing FROM public.verifications WHERE user_id = _uid FOR UPDATE;
  IF FOUND AND _existing.status = 'approved' THEN
    RAISE EXCEPTION 'Your identity is already verified' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.verifications (
    user_id, aadhaar_name, aadhaar_number_masked, front_image_url, back_image_url, status, admin_notes
  ) VALUES (
    _uid, btrim(_aadhaar_name), 'XXXX-XXXX-' || _aadhaar_last4, _front_path, _back_path, 'pending', ''
  )
  ON CONFLICT (user_id) DO UPDATE SET
    aadhaar_name = EXCLUDED.aadhaar_name,
    aadhaar_number_masked = EXCLUDED.aadhaar_number_masked,
    front_image_url = EXCLUDED.front_image_url,
    back_image_url = EXCLUDED.back_image_url,
    status = 'pending',
    admin_notes = '';
END;
$$;


-- -----------------------------------------------------------------------------
-- 16. Admin operations (every one is logged in admin_logs)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_review_verification(_verification_id UUID, _status TEXT, _notes TEXT DEFAULT '')
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _admin UUID := public.require_admin();
  _v RECORD;
BEGIN
  IF _status NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Status must be approved or rejected' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO _v FROM public.verifications WHERE id = _verification_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verification not found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.verifications
     SET status = _status, admin_notes = left(coalesce(_notes, ''), 1000)
   WHERE id = _verification_id;

  PERFORM private.log_admin(_admin, _status || '_verification', 'verification', _verification_id::text,
    format('Verification for user %s set to %s', _v.user_id, _status));
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_suspended(_user_id UUID, _suspended BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _admin UUID := public.require_admin();
BEGIN
  IF _user_id = _admin THEN
    RAISE EXCEPTION 'You cannot suspend your own account' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.profiles SET is_deleted = coalesce(_suspended, false) WHERE user_id = _user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;
  PERFORM private.log_admin(_admin, CASE WHEN _suspended THEN 'suspend_user' ELSE 'restore_user' END,
    'user', _user_id::text, '');
END;
$$;

-- Pays the chosen helper. Fails if there is nobody to pay.
CREATE OR REPLACE FUNCTION public.admin_release_escrow(_escrow_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _admin UUID := public.require_admin();
  _job_id UUID;
  _job RECORD;
  _paid INTEGER;
BEGIN
  SELECT job_id INTO _job_id FROM public.escrow WHERE id = _escrow_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Escrow not found' USING ERRCODE = 'P0002';
  END IF;

  -- Same lock order as confirm_completion (job, then escrow) to avoid deadlocks.
  SELECT * INTO _job FROM public.jobs WHERE id = _job_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.escrow WHERE id = _escrow_id AND status = 'held') THEN
    RAISE EXCEPTION 'This escrow has already been settled' USING ERRCODE = 'P0001';
  END IF;
  IF _job.selected_helper_id IS NULL THEN
    RAISE EXCEPTION 'No helper has been chosen for this job, so there is nobody to pay. Refund it instead.'
      USING ERRCODE = 'P0001';
  END IF;

  _paid := private.release_held_escrow(_job_id, _job.selected_helper_id,
    'Payment for job (released by admin): ' || _job.title);

  IF _job.status = 'in_progress' THEN
    UPDATE public.jobs SET status = 'completed', completed_at = now() WHERE id = _job_id;
    UPDATE public.profiles
       SET completed_jobs = completed_jobs + 1
     WHERE user_id IN (_job.poster_id, _job.selected_helper_id);
  END IF;

  PERFORM private.log_admin(_admin, 'release_escrow', 'escrow', _escrow_id::text,
    format('Released %s credits to helper %s for job "%s"', _paid, _job.selected_helper_id, _job.title));
  RETURN _paid;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_refund_escrow(_escrow_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _admin UUID := public.require_admin();
  _job_id UUID;
  _job RECORD;
  _refunded INTEGER;
BEGIN
  SELECT job_id INTO _job_id FROM public.escrow WHERE id = _escrow_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Escrow not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO _job FROM public.jobs WHERE id = _job_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.escrow WHERE id = _escrow_id AND status = 'held') THEN
    RAISE EXCEPTION 'This escrow has already been settled' USING ERRCODE = 'P0001';
  END IF;

  _refunded := private.refund_held_escrow(_job_id, 'Refund (by admin) for job: ' || _job.title);

  IF _job.status IN ('open', 'in_progress') THEN
    UPDATE public.jobs SET status = 'cancelled', cancelled_at = now() WHERE id = _job_id;
    UPDATE public.bids SET status = 'rejected' WHERE job_id = _job_id AND status = 'pending';
  END IF;

  PERFORM private.log_admin(_admin, 'refund_escrow', 'escrow', _escrow_id::text,
    format('Refunded %s credits to the poster of "%s"', _refunded, _job.title));
  RETURN _refunded;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_grant_credits(_user_id UUID, _amount INTEGER, _reason TEXT)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _admin UUID := public.require_admin();
  _balance INTEGER;
BEGIN
  IF _amount IS NULL OR _amount < 1 OR _amount > 500 THEN
    RAISE EXCEPTION 'Amount must be between 1 and 500' USING ERRCODE = '22023';
  END IF;
  IF char_length(btrim(coalesce(_reason, ''))) < 3 THEN
    RAISE EXCEPTION 'Please give a reason' USING ERRCODE = '22023';
  END IF;

  UPDATE public.profiles SET credits_balance = credits_balance + _amount
   WHERE user_id = _user_id
  RETURNING credits_balance INTO _balance;
  IF _balance IS NULL THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.transactions (user_id, type, amount, description, balance_after)
  VALUES (_user_id, 'admin_adjustment', _amount, left(btrim(_reason), 200), _balance);

  PERFORM private.log_admin(_admin, 'grant_credits', 'user', _user_id::text,
    format('Granted %s credits: %s', _amount, btrim(_reason)));
  RETURN _balance;
END;
$$;

-- Refunds any held escrow before deleting, so credits are never destroyed.
CREATE OR REPLACE FUNCTION public.admin_remove_job(_job_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _admin UUID := public.require_admin();
  _job RECORD;
  _refunded INTEGER;
BEGIN
  SELECT * INTO _job FROM public.jobs WHERE id = _job_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job not found' USING ERRCODE = 'P0002';
  END IF;

  _refunded := private.refund_held_escrow(_job_id, 'Refund for removed job: ' || _job.title);
  DELETE FROM public.jobs WHERE id = _job_id;

  PERFORM private.log_admin(_admin, 'delete_job', 'job', _job_id::text,
    format('Removed "%s" and refunded %s credits', _job.title, _refunded));
  RETURN _refunded;
END;
$$;


-- -----------------------------------------------------------------------------
-- 17. Daily credits: idempotent per day, callable only by trusted roles
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.grant_daily_credits(_amount INTEGER DEFAULT 5)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  -- The community is in India, so "today" starts at midnight IST.
  _day_start TIMESTAMPTZ := date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
  _count INTEGER;
BEGIN
  IF _amount IS NULL OR _amount < 1 OR _amount > 50 THEN
    RAISE EXCEPTION 'Invalid daily amount';
  END IF;

  -- Serialise concurrent invocations so nobody is credited twice.
  PERFORM pg_advisory_xact_lock(hashtext('ginie.grant_daily_credits'));

  WITH eligible AS (
    SELECT p.user_id
      FROM public.profiles p
     WHERE NOT p.is_deleted
       AND NOT EXISTS (
         SELECT 1 FROM public.transactions t
          WHERE t.user_id = p.user_id AND t.type = 'daily_bonus' AND t.created_at >= _day_start
       )
  ),
  credited AS (
    UPDATE public.profiles p
       SET credits_balance = p.credits_balance + _amount
      FROM eligible e
     WHERE p.user_id = e.user_id
    RETURNING p.user_id, p.credits_balance
  )
  INSERT INTO public.transactions (user_id, type, amount, description, balance_after)
  SELECT user_id, 'daily_bonus', _amount, 'Daily credit bonus', credits_balance FROM credited;

  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count;
END;
$$;


-- -----------------------------------------------------------------------------
-- 18. Function privileges
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  _fn RECORD;
BEGIN
  -- Signed-in operations (each checks auth.uid() itself).
  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN (
         'post_job', 'place_bid', 'select_helper', 'mark_job_done', 'confirm_completion',
         'complete_job', 'cancel_job', 'submit_rating', 'submit_verification',
         'admin_review_verification', 'admin_set_user_suspended', 'admin_release_escrow',
         'admin_refund_escrow', 'admin_grant_credits', 'admin_remove_job',
         'is_admin', 'is_active_user', 'is_job_participant', 'is_job_poster', 'can_chat',
         'has_approved_verification', 'require_active_user', 'require_admin', 'has_role',
         'get_user_role'
       )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', _fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', _fn.sig);
  END LOOP;

  -- Public, read-only.
  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname IN ('get_community_stats', 'try_uuid')
  LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon, authenticated, service_role', _fn.sig);
  END LOOP;

  -- Trusted callers only (pg_cron runs as postgres; the edge function uses service_role).
  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('grant_daily_credits', 'handle_new_user', 'protect_profile_columns', 'update_avg_rating')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', _fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', _fn.sig);
  END LOOP;
END $$;

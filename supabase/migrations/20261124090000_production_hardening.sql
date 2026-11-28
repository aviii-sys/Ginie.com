-- =============================================================================
-- Ginie: production hardening
-- =============================================================================
--
--   1. Rate limits on posting, offers, messages and verification resubmission
--   2. Reports (trust & safety) with admin review
--   3. In-app notifications, written by triggers, delivered over Realtime
--   4. Self-service account deletion (anonymise, refund, remove uploads)
--   5. Client error log for monitoring
--   6. Ledger reconciliation for balances that predate the ledger
--   7. Storage: stop public listing of buckets (public URLs keep working)
--
-- Depends on 20261123120000_security_hardening_and_public_access.sql.
-- Additive: no existing rows are rewritten.
-- Rollback: supabase/rollbacks/20261124090000_production_hardening.down.sql
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 0. Schema additions
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- 'opening_balance' records history from before the ledger existed (signed amount).
ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_type_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_type_check CHECK (
  type IN (
    'credit_added', 'credit_deducted', 'escrow_hold', 'escrow_release',
    'escrow_refund', 'daily_bonus', 'refund', 'signup_bonus', 'admin_adjustment',
    'opening_balance'
  )
) NOT VALID;

-- Indexes the rate limits count against.
CREATE INDEX IF NOT EXISTS idx_jobs_poster_created ON public.jobs(poster_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bids_helper_created ON public.bids(helper_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender_created ON public.messages(sender_id, created_at DESC);


-- -----------------------------------------------------------------------------
-- 1. Rate limits
--
-- Enforced by triggers, so they apply to every path (functions, direct inserts
-- and old clients alike). Limits are generous for real use and stop floods.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.too_many(_what TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'You''re % too quickly. Please wait a little and try again.', _what USING ERRCODE = 'P0001';
END;
$$;

CREATE OR REPLACE FUNCTION private.rate_limit_jobs()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM public.jobs WHERE poster_id = NEW.poster_id AND created_at > now() - interval '24 hours') >= 10 THEN
    PERFORM private.too_many('posting jobs');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.rate_limit_bids()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM public.bids WHERE helper_id = NEW.helper_id AND created_at > now() - interval '1 hour') >= 20 THEN
    PERFORM private.too_many('sending offers');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.rate_limit_messages()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM public.messages WHERE sender_id = NEW.sender_id AND created_at > now() - interval '1 minute') >= 20 THEN
    PERFORM private.too_many('sending messages');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.rate_limit_verifications()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- Only resubmissions (pending -> pending); admin reviews change the status.
  IF OLD.status = 'pending' AND NEW.status = 'pending' AND OLD.updated_at > now() - interval '10 minutes' THEN
    PERFORM private.too_many('resubmitting documents');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS rate_limit_jobs ON public.jobs;
CREATE TRIGGER rate_limit_jobs BEFORE INSERT ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION private.rate_limit_jobs();

DROP TRIGGER IF EXISTS rate_limit_bids ON public.bids;
CREATE TRIGGER rate_limit_bids BEFORE INSERT ON public.bids
  FOR EACH ROW EXECUTE FUNCTION private.rate_limit_bids();

DROP TRIGGER IF EXISTS rate_limit_messages ON public.messages;
CREATE TRIGGER rate_limit_messages BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.rate_limit_messages();

DROP TRIGGER IF EXISTS rate_limit_verifications ON public.verifications;
CREATE TRIGGER rate_limit_verifications BEFORE UPDATE ON public.verifications
  FOR EACH ROW EXECUTE FUNCTION private.rate_limit_verifications();


-- -----------------------------------------------------------------------------
-- 2. Notifications
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN (
    'new_offer', 'offer_accepted', 'offer_declined', 'job_marked_done', 'job_completed',
    'job_cancelled', 'new_message', 'verification_reviewed', 'rating_received',
    'report_received', 'credits_granted'
  )),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  link TEXT,
  job_id UUID REFERENCES public.jobs(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications(user_id) WHERE read_at IS NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read own notifications" ON public.notifications;
CREATE POLICY "Members read own notifications" ON public.notifications
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

REVOKE ALL ON public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION private.notify(
  _user_id UUID, _kind TEXT, _title TEXT, _body TEXT, _link TEXT, _job_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  INSERT INTO public.notifications (user_id, kind, title, body, link, job_id)
  SELECT _user_id, _kind, left(_title, 200), left(coalesce(_body, ''), 400), _link, _job_id
  WHERE _user_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.profiles WHERE user_id = _user_id AND deleted_at IS NULL);
$$;

CREATE OR REPLACE FUNCTION private.first_name(_user_id UUID)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT coalesce(nullif(split_part(btrim(full_name), ' ', 1), ''), 'A neighbour')
    FROM public.profiles WHERE user_id = _user_id
$$;

CREATE OR REPLACE FUNCTION private.notify_on_bid()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _job RECORD;
BEGIN
  SELECT id, title, poster_id, status INTO _job FROM public.jobs WHERE id = NEW.job_id;

  IF TG_OP = 'INSERT' THEN
    PERFORM private.notify(_job.poster_id, 'new_offer',
      format('New offer on “%s”', _job.title),
      format('%s offered to help.', private.first_name(NEW.helper_id)),
      '/job/' || _job.id, _job.id);
  ELSIF NEW.status IS DISTINCT FROM OLD.status AND OLD.status = 'pending' THEN
    IF NEW.status = 'accepted' THEN
      PERFORM private.notify(NEW.helper_id, 'offer_accepted',
        format('You''ve been chosen for “%s”', _job.title),
        'Say hello and arrange the details in chat.', '/chat/' || _job.id, _job.id);
    ELSIF NEW.status = 'rejected' AND _job.status = 'cancelled' THEN
      PERFORM private.notify(NEW.helper_id, 'job_cancelled',
        format('“%s” was cancelled', _job.title), 'Thanks for offering to help.', '/jobs', _job.id);
    ELSIF NEW.status = 'rejected' THEN
      PERFORM private.notify(NEW.helper_id, 'offer_declined',
        format('Someone else was chosen for “%s”', _job.title),
        'Thanks for offering. There are other neighbours who need a hand.', '/jobs', _job.id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.notify_on_job()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _paid INTEGER;
BEGIN
  IF NEW.helper_marked_done_at IS NOT NULL AND OLD.helper_marked_done_at IS NULL THEN
    PERFORM private.notify(NEW.poster_id, 'job_marked_done',
      format('%s marked “%s” as done', private.first_name(NEW.selected_helper_id), NEW.title),
      'Check the work, then confirm to release the credits.', '/chat/' || NEW.id, NEW.id);
  END IF;

  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    SELECT coalesce(sum(amount), 0) INTO _paid FROM public.escrow WHERE job_id = NEW.id AND status = 'released';
    PERFORM private.notify(NEW.selected_helper_id, 'job_completed',
      format('“%s” is complete', NEW.title),
      format('%s credits were added to your wallet. Don''t forget to leave a rating.', _paid),
      '/rate/' || NEW.id, NEW.id);
  END IF;

  -- Pending offers get their own message from notify_on_bid; this covers the chosen helper.
  IF NEW.status = 'cancelled' AND OLD.status = 'in_progress' THEN
    PERFORM private.notify(OLD.selected_helper_id, 'job_cancelled',
      format('“%s” was cancelled', NEW.title), 'The Ginie team cancelled this job.', '/dashboard', NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

-- One unread "new message" notification per conversation, so a chatty
-- exchange doesn't bury everything else.
CREATE OR REPLACE FUNCTION private.notify_on_message()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _job RECORD;
  _recipient UUID;
BEGIN
  SELECT id, title, poster_id, selected_helper_id INTO _job FROM public.jobs WHERE id = NEW.job_id;
  _recipient := CASE WHEN NEW.sender_id = _job.poster_id THEN _job.selected_helper_id ELSE _job.poster_id END;
  IF _recipient IS NULL THEN
    RETURN NEW;
  END IF;
  -- Also skip when "marked as done" is unread: mark_job_done posts a chat
  -- message too, and one event should produce one notification.
  IF NOT EXISTS (
    SELECT 1 FROM public.notifications
     WHERE user_id = _recipient AND job_id = _job.id AND read_at IS NULL
       AND kind IN ('new_message', 'job_marked_done')
  ) THEN
    PERFORM private.notify(_recipient, 'new_message',
      format('New message from %s', private.first_name(NEW.sender_id)),
      format('About “%s”', _job.title), '/chat/' || _job.id, _job.id);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.notify_on_verification()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved', 'rejected') THEN
    PERFORM private.notify(NEW.user_id, 'verification_reviewed',
      CASE WHEN NEW.status = 'approved' THEN 'Your identity is verified' ELSE 'Your verification needs another look' END,
      CASE WHEN NEW.status = 'approved' THEN 'A verified badge now shows on your profile.'
           ELSE coalesce(nullif(NEW.admin_notes, ''), 'Please check the notes and resubmit.') END,
      '/profile');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.notify_on_rating()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM private.notify(NEW.rated_id, 'rating_received',
    format('%s rated you %s out of 5', private.first_name(NEW.rater_id), NEW.stars),
    coalesce(nullif(left(NEW.review, 120), ''), 'See it on your public profile.'),
    '/helpers/' || NEW.rated_id, NEW.job_id);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.notify_on_grant()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.type = 'admin_adjustment' AND NEW.amount > 0 THEN
    PERFORM private.notify(NEW.user_id, 'credits_granted',
      format('You received %s credits', NEW.amount), coalesce(NEW.description, ''), '/wallet');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notify_on_bid ON public.bids;
CREATE TRIGGER notify_on_bid AFTER INSERT OR UPDATE OF status ON public.bids
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_bid();

DROP TRIGGER IF EXISTS notify_on_job ON public.jobs;
CREATE TRIGGER notify_on_job AFTER UPDATE ON public.jobs
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_job();

DROP TRIGGER IF EXISTS notify_on_message ON public.messages;
CREATE TRIGGER notify_on_message AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_message();

DROP TRIGGER IF EXISTS notify_on_verification ON public.verifications;
CREATE TRIGGER notify_on_verification AFTER UPDATE OF status ON public.verifications
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_verification();

DROP TRIGGER IF EXISTS notify_on_rating ON public.ratings;
CREATE TRIGGER notify_on_rating AFTER INSERT ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_rating();

DROP TRIGGER IF EXISTS notify_on_grant ON public.transactions;
CREATE TRIGGER notify_on_grant AFTER INSERT ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_grant();

CREATE OR REPLACE FUNCTION public.mark_notifications_read(_ids UUID[] DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
  _count INTEGER;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to continue' USING ERRCODE = '28000';
  END IF;
  UPDATE public.notifications
     SET read_at = now()
   WHERE user_id = _uid AND read_at IS NULL AND (_ids IS NULL OR id = ANY(_ids));
  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count;
END;
$$;

-- Housekeeping for pg_cron: read notifications older than 90 days.
CREATE OR REPLACE FUNCTION public.prune_notifications()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _count INTEGER;
BEGIN
  DELETE FROM public.notifications WHERE read_at IS NOT NULL AND read_at < now() - interval '90 days';
  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count;
END;
$$;


-- -----------------------------------------------------------------------------
-- 3. Reports
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('job', 'user', 'message')),
  target_id UUID NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'scam', 'inappropriate', 'unsafe', 'other')),
  details TEXT NOT NULL DEFAULT '' CHECK (char_length(details) <= 1000),
  -- What was reported, as it was at the time. Admins can't read private chats,
  -- so a reported message is kept here for review.
  snapshot TEXT NOT NULL DEFAULT '',
  -- Who is responsible for the target (message sender, job poster, or the
  -- member), so admins can act on them without reading the chat.
  target_owner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  admin_notes TEXT NOT NULL DEFAULT '',
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS reports_one_open_per_target
  ON public.reports(reporter_id, target_type, target_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS idx_reports_status_created ON public.reports(status, created_at DESC);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reporters read own reports" ON public.reports;
DROP POLICY IF EXISTS "Admins read all reports" ON public.reports;
CREATE POLICY "Reporters read own reports" ON public.reports
  FOR SELECT TO authenticated USING (auth.uid() = reporter_id);
CREATE POLICY "Admins read all reports" ON public.reports
  FOR SELECT TO authenticated USING (public.is_admin());

REVOKE ALL ON public.reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.reports TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_report(
  _target_type TEXT, _target_id UUID, _reason TEXT, _details TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := public.require_active_user();
  _report_id UUID;
  _admin RECORD;
  _snapshot TEXT;
  _owner UUID;
BEGIN
  IF _reason NOT IN ('spam', 'scam', 'inappropriate', 'unsafe', 'other') THEN
    RAISE EXCEPTION 'Please choose a reason' USING ERRCODE = '22023';
  END IF;
  IF char_length(coalesce(_details, '')) > 1000 THEN
    RAISE EXCEPTION 'Details must be 1000 characters or fewer' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM public.reports WHERE reporter_id = _uid AND created_at > now() - interval '24 hours') >= 10 THEN
    PERFORM private.too_many('sending reports');
  END IF;

  IF _target_type = 'job' THEN
    SELECT title, poster_id INTO _snapshot, _owner FROM public.jobs WHERE id = _target_id AND poster_id <> _uid;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'That job can''t be reported' USING ERRCODE = 'P0002';
    END IF;
  ELSIF _target_type = 'user' THEN
    SELECT full_name, user_id INTO _snapshot, _owner FROM public.profiles WHERE user_id = _target_id AND deleted_at IS NULL AND user_id <> _uid;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'That member can''t be reported' USING ERRCODE = 'P0002';
    END IF;
  ELSIF _target_type = 'message' THEN
    -- Only someone in the conversation can report a message, and not their own.
    SELECT m.content, m.sender_id INTO _snapshot, _owner FROM public.messages m
     WHERE m.id = _target_id AND m.sender_id <> _uid AND public.is_job_participant(m.job_id);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'That message can''t be reported' USING ERRCODE = 'P0002';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unknown report type' USING ERRCODE = '22023';
  END IF;

  BEGIN
    INSERT INTO public.reports (reporter_id, target_type, target_id, reason, details, snapshot, target_owner_id)
    VALUES (_uid, _target_type, _target_id, _reason, btrim(coalesce(_details, '')), left(coalesce(_snapshot, ''), 1000), _owner)
    RETURNING id INTO _report_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'You''ve already reported this. Our team will look at it.' USING ERRCODE = 'P0001';
  END;

  FOR _admin IN SELECT DISTINCT user_id FROM public.user_roles WHERE role = 'admin' LOOP
    PERFORM private.notify(_admin.user_id, 'report_received',
      format('New report: %s', _reason), format('A %s was reported.', _target_type), '/admin?tab=reports');
  END LOOP;

  RETURN _report_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_resolve_report(_report_id UUID, _status TEXT, _notes TEXT DEFAULT '')
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _admin UUID := public.require_admin();
  _r RECORD;
BEGIN
  IF _status NOT IN ('resolved', 'dismissed') THEN
    RAISE EXCEPTION 'Status must be resolved or dismissed' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO _r FROM public.reports WHERE id = _report_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Report not found' USING ERRCODE = 'P0002';
  END IF;
  IF _r.status <> 'open' THEN
    RAISE EXCEPTION 'This report has already been closed' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.reports
     SET status = _status, admin_notes = left(coalesce(_notes, ''), 1000), resolved_by = _admin, resolved_at = now()
   WHERE id = _report_id;

  PERFORM private.log_admin(_admin, _status || '_report', 'report', _report_id::text,
    format('%s report (%s) on %s %s', initcap(_status), _r.reason, _r.target_type, _r.target_id));
END;
$$;


-- -----------------------------------------------------------------------------
-- 4. Self-service account deletion
--
-- Anonymises rather than hard-deleting, because completed jobs, ratings and
-- the ledger belong to other members too. Returns the storage objects to
-- remove; the delete-account edge function removes them and disables sign-in.
-- Safe to call again if a later step failed.
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS JSON
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
  _job RECORD;
  _files JSON;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to continue' USING ERRCODE = '28000';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = _uid) THEN
    RAISE EXCEPTION 'Account not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = _uid AND deleted_at IS NOT NULL) THEN
    IF EXISTS (
      SELECT 1 FROM public.jobs
       WHERE status = 'in_progress' AND (poster_id = _uid OR selected_helper_id = _uid)
    ) THEN
      RAISE EXCEPTION 'You have jobs in progress. Finish them, or ask the Ginie team to cancel them, before deleting your account.'
        USING ERRCODE = 'P0001';
    END IF;

    -- Close open requests and return their credits (keeps every ledger consistent).
    FOR _job IN SELECT id, title FROM public.jobs WHERE poster_id = _uid AND status = 'open' FOR UPDATE LOOP
      PERFORM private.refund_held_escrow(_job.id, 'Refund for job closed when the account was deleted: ' || _job.title);
      UPDATE public.jobs SET status = 'cancelled', cancelled_at = now() WHERE id = _job.id;
      UPDATE public.bids SET status = 'rejected' WHERE job_id = _job.id AND status = 'pending';
    END LOOP;

    -- Withdraw offers, remove personal content, keep what others rely on.
    DELETE FROM public.bids WHERE helper_id = _uid AND status = 'pending';
    UPDATE public.messages SET content = '[message removed]', image_url = NULL WHERE sender_id = _uid;
    UPDATE public.ratings SET review = '' WHERE rater_id = _uid;
    DELETE FROM public.verifications WHERE user_id = _uid;
    DELETE FROM public.notifications WHERE user_id = _uid;
    DELETE FROM public.user_roles WHERE user_id = _uid;

    UPDATE public.profiles SET
      full_name = 'Former member', bio = '', avatar_url = '', skills = '{}', qualifications = '{}',
      categories = '{}', location = '', portfolio_images = '{}', location_lat = NULL, location_lng = NULL,
      is_available = false, is_deleted = true, deleted_at = now()
    WHERE user_id = _uid;

    PERFORM private.log_admin(_uid, 'account_deleted', 'user', _uid::text, 'Member deleted their own account');
  END IF;

  SELECT coalesce(json_agg(json_build_object('bucket', bucket_id, 'name', name)), '[]'::json)
    INTO _files
    FROM storage.objects
   WHERE (bucket_id IN ('aadhaar-docs', 'avatars', 'portfolio', 'job-images') AND (storage.foldername(name))[1] = _uid::text)
      OR (bucket_id = 'chat-images' AND (storage.foldername(name))[2] = _uid::text);

  RETURN json_build_object('files', _files);
END;
$$;


-- -----------------------------------------------------------------------------
-- 5. Client error log
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.client_errors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  stack TEXT,
  path TEXT,
  release TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_client_errors_created ON public.client_errors(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_client_errors_user_created ON public.client_errors(user_id, created_at DESC);

ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read client errors" ON public.client_errors;
CREATE POLICY "Admins read client errors" ON public.client_errors
  FOR SELECT TO authenticated USING (public.is_admin());

REVOKE ALL ON public.client_errors FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.client_errors TO authenticated;

-- Anyone may report an error, but quietly throttled, size-capped, and with
-- the query string stripped from the path.
CREATE OR REPLACE FUNCTION public.log_client_error(
  _message TEXT, _stack TEXT DEFAULT NULL, _path TEXT DEFAULT NULL, _release TEXT DEFAULT NULL, _user_agent TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
BEGIN
  IF coalesce(btrim(_message), '') = '' THEN
    RETURN;
  END IF;
  IF _uid IS NOT NULL THEN
    IF (SELECT count(*) FROM public.client_errors WHERE user_id = _uid AND created_at > now() - interval '10 minutes') >= 20 THEN
      RETURN;
    END IF;
  ELSIF (SELECT count(*) FROM public.client_errors WHERE user_id IS NULL AND created_at > now() - interval '1 minute') >= 60 THEN
    RETURN;
  END IF;

  INSERT INTO public.client_errors (user_id, message, stack, path, release, user_agent)
  VALUES (
    _uid,
    left(_message, 500),
    left(_stack, 4000),
    left(split_part(split_part(coalesce(_path, ''), '?', 1), '#', 1), 300),
    left(_release, 40),
    left(_user_agent, 300)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.prune_client_errors()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _count INTEGER;
BEGIN
  DELETE FROM public.client_errors WHERE created_at < now() - interval '30 days';
  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count;
END;
$$;


-- -----------------------------------------------------------------------------
-- 6. Ledger reconciliation
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_ledger_report()
RETURNS TABLE (user_id UUID, full_name TEXT, balance INTEGER, ledger_total INTEGER, difference INTEGER)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  PERFORM public.require_admin();
  RETURN QUERY
  SELECT p.user_id, p.full_name, p.credits_balance,
         coalesce(t.total, 0)::integer,
         (p.credits_balance - coalesce(t.total, 0))::integer
    FROM public.profiles p
    LEFT JOIN (
      SELECT x.user_id,
             sum(CASE WHEN x.type IN ('escrow_hold', 'credit_deducted') THEN -x.amount ELSE x.amount END) AS total
        FROM public.transactions x
       GROUP BY x.user_id
    ) t ON t.user_id = p.user_id
   WHERE p.credits_balance <> coalesce(t.total, 0)
   ORDER BY abs(p.credits_balance - coalesce(t.total, 0)) DESC;
END;
$$;

-- Records an 'opening_balance' entry for each mismatch. Balances are not
-- changed; the ledger is brought into line with what members already hold.
CREATE OR REPLACE FUNCTION public.admin_reconcile_ledger()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _admin UUID := public.require_admin();
  _row RECORD;
  _count INTEGER := 0;
BEGIN
  FOR _row IN SELECT * FROM public.admin_ledger_report() LOOP
    INSERT INTO public.transactions (user_id, type, amount, description, balance_after)
    VALUES (_row.user_id, 'opening_balance', _row.difference,
            'Opening balance (activity before the ledger was introduced)', _row.balance);
    _count := _count + 1;
  END LOOP;
  IF _count > 0 THEN
    PERFORM private.log_admin(_admin, 'reconcile_ledger', 'ledger', NULL,
      format('Recorded opening balances for %s members', _count));
  END IF;
  RETURN _count;
END;
$$;


-- -----------------------------------------------------------------------------
-- 7. Storage: no bucket-wide listing. Public URLs don't depend on these policies.
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Portfolio images are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Job images are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Members read own public uploads" ON storage.objects;

-- Uploads with upsert (avatars) need to read the object being replaced.
CREATE POLICY "Members read own public uploads" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id IN ('avatars', 'portfolio', 'job-images')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );


-- -----------------------------------------------------------------------------
-- 8. Function privileges
-- -----------------------------------------------------------------------------

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;

DO $$
DECLARE
  _fn RECORD;
BEGIN
  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN (
         'mark_notifications_read', 'submit_report', 'admin_resolve_report', 'delete_my_account',
         'admin_ledger_report', 'admin_reconcile_ledger'
       )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', _fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', _fn.sig);
  END LOOP;

  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'log_client_error'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', _fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon, authenticated, service_role', _fn.sig);
  END LOOP;

  FOR _fn IN
    SELECT p.oid::regprocedure AS sig
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname IN ('prune_notifications', 'prune_client_errors')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', _fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', _fn.sig);
  END LOOP;
END $$;

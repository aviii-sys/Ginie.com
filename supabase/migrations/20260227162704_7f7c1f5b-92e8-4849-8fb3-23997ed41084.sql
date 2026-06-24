
-- Jobs table
CREATE TABLE public.jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  poster_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  subcategory TEXT NOT NULL DEFAULT '',
  location_text TEXT DEFAULT '',
  location_lat DOUBLE PRECISION,
  location_lng DOUBLE PRECISION,
  date_time TIMESTAMP WITH TIME ZONE,
  urgency TEXT NOT NULL DEFAULT 'normal' CHECK (urgency IN ('low', 'normal', 'high', 'urgent')),
  credit_reward INTEGER NOT NULL CHECK (credit_reward >= 1 AND credit_reward <= 20),
  images TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  selected_helper_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Bids table
CREATE TABLE public.bids (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  helper_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT NOT NULL DEFAULT '',
  suggested_credits INTEGER,
  timeline TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(job_id, helper_id)
);

-- Escrow table
CREATE TABLE public.escrow (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  payer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'held' CHECK (status IN ('held', 'released', 'refunded')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Messages table (real-time chat)
CREATE TABLE public.messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  is_delivery BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Ratings table
CREATE TABLE public.ratings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  rater_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rated_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stars INTEGER NOT NULL CHECK (stars >= 1 AND stars <= 5),
  review TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(job_id, rater_id)
);

-- Storage bucket for job images
INSERT INTO storage.buckets (id, name, public) VALUES ('job-images', 'job-images', true);

-- Enable RLS on all tables
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escrow ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;

-- Jobs policies
CREATE POLICY "Anyone can view open jobs" ON public.jobs FOR SELECT USING (true);
CREATE POLICY "Posters can create jobs" ON public.jobs FOR INSERT WITH CHECK (auth.uid() = poster_id);
CREATE POLICY "Posters can update own jobs" ON public.jobs FOR UPDATE USING (auth.uid() = poster_id OR auth.uid() = selected_helper_id);

-- Bids policies
CREATE POLICY "Job poster and bidder can view bids" ON public.bids FOR SELECT USING (
  auth.uid() = helper_id OR
  auth.uid() IN (SELECT poster_id FROM public.jobs WHERE id = job_id)
);
CREATE POLICY "Helpers can create bids" ON public.bids FOR INSERT WITH CHECK (auth.uid() = helper_id);
CREATE POLICY "Bid updates by poster or helper" ON public.bids FOR UPDATE USING (
  auth.uid() = helper_id OR
  auth.uid() IN (SELECT poster_id FROM public.jobs WHERE id = job_id)
);

-- Escrow policies
CREATE POLICY "Payer can view own escrow" ON public.escrow FOR SELECT USING (
  auth.uid() = payer_id OR
  auth.uid() IN (SELECT selected_helper_id FROM public.jobs WHERE id = job_id)
);
CREATE POLICY "Payer can create escrow" ON public.escrow FOR INSERT WITH CHECK (auth.uid() = payer_id);
CREATE POLICY "System can update escrow" ON public.escrow FOR UPDATE USING (
  auth.uid() = payer_id
);

-- Messages policies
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

-- Ratings policies
CREATE POLICY "Anyone can view ratings" ON public.ratings FOR SELECT USING (true);
CREATE POLICY "Participants can rate" ON public.ratings FOR INSERT WITH CHECK (auth.uid() = rater_id);

-- Storage policies for job images
CREATE POLICY "Job images are publicly accessible" ON storage.objects FOR SELECT USING (bucket_id = 'job-images');
CREATE POLICY "Authenticated users can upload job images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'job-images' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Indexes
CREATE INDEX idx_jobs_poster_id ON public.jobs(poster_id);
CREATE INDEX idx_jobs_status ON public.jobs(status);
CREATE INDEX idx_jobs_category ON public.jobs(category);
CREATE INDEX idx_jobs_location ON public.jobs(location_lat, location_lng);
CREATE INDEX idx_bids_job_id ON public.bids(job_id);
CREATE INDEX idx_bids_helper_id ON public.bids(helper_id);
CREATE INDEX idx_messages_job_id ON public.messages(job_id);
CREATE INDEX idx_messages_created_at ON public.messages(created_at);
CREATE INDEX idx_ratings_rated_id ON public.ratings(rated_id);
CREATE INDEX idx_escrow_job_id ON public.escrow(job_id);

-- Triggers
CREATE TRIGGER update_jobs_updated_at BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_escrow_updated_at BEFORE UPDATE ON public.escrow FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- Function to complete a job: release escrow, update balances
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

  -- Release escrow
  SELECT * INTO _escrow FROM public.escrow WHERE job_id = _job_id AND status = 'held' LIMIT 1;
  IF _escrow IS NOT NULL THEN
    UPDATE public.escrow SET status = 'released' WHERE id = _escrow.id;

    -- Add credits to helper
    SELECT credits_balance INTO _helper_balance FROM public.profiles WHERE user_id = _job.selected_helper_id;
    UPDATE public.profiles SET credits_balance = credits_balance + _escrow.amount WHERE user_id = _job.selected_helper_id;

    -- Log transaction for helper
    INSERT INTO public.transactions (user_id, type, amount, description, balance_after)
    VALUES (_job.selected_helper_id, 'credit_added', _escrow.amount, 'Payment for job: ' || _job.title, _helper_balance + _escrow.amount);
  END IF;

  -- Update job status
  UPDATE public.jobs SET status = 'completed' WHERE id = _job_id;

  -- Increment completed_jobs for both
  UPDATE public.profiles SET completed_jobs = completed_jobs + 1 WHERE user_id IN (_job.poster_id, _job.selected_helper_id);
END;
$$;

-- Function to update average rating
CREATE OR REPLACE FUNCTION public.update_avg_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _avg NUMERIC;
BEGIN
  SELECT COALESCE(AVG(stars), 0) INTO _avg FROM public.ratings WHERE rated_id = NEW.rated_id;
  UPDATE public.profiles SET rating = ROUND(_avg, 2) WHERE user_id = NEW.rated_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_rating_avg AFTER INSERT ON public.ratings FOR EACH ROW EXECUTE FUNCTION public.update_avg_rating();

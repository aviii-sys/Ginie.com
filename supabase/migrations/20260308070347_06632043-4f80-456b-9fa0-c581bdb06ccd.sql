
-- Create verifications table
CREATE TABLE public.verifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  aadhaar_name TEXT NOT NULL DEFAULT '',
  aadhaar_number_masked TEXT NOT NULL DEFAULT '',
  front_image_url TEXT NOT NULL DEFAULT '',
  back_image_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

-- Enable RLS
ALTER TABLE public.verifications ENABLE ROW LEVEL SECURITY;

-- Users can view their own verification
CREATE POLICY "Users can view own verification"
ON public.verifications FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Users can insert own verification
CREATE POLICY "Users can insert own verification"
ON public.verifications FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Users can update own verification (for resubmission)
CREATE POLICY "Users can update own verification"
ON public.verifications FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Admins can view all verifications
CREATE POLICY "Admins can view all verifications"
ON public.verifications FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Admins can update all verifications (approve/reject)
CREATE POLICY "Admins can update all verifications"
ON public.verifications FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'));

-- Create aadhaar-docs storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('aadhaar-docs', 'aadhaar-docs', false);

-- Storage RLS: users can upload their own docs
CREATE POLICY "Users can upload own aadhaar docs"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'aadhaar-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Storage RLS: users can view their own docs
CREATE POLICY "Users can view own aadhaar docs"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'aadhaar-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Storage RLS: admins can view all docs
CREATE POLICY "Admins can view all aadhaar docs"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'aadhaar-docs' AND has_role(auth.uid(), 'admin'));

-- Update trigger for updated_at
CREATE TRIGGER update_verifications_updated_at
  BEFORE UPDATE ON public.verifications
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

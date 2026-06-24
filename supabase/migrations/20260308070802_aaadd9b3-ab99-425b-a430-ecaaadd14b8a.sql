
-- Add location coordinates, availability, and work radius to profiles
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS location_lat DOUBLE PRECISION DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS location_lng DOUBLE PRECISION DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS is_available BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS work_radius_km INTEGER NOT NULL DEFAULT 10;

ALTER TABLE public.band_members
  ADD COLUMN remind_practices boolean NOT NULL DEFAULT true,
  ADD COLUMN remind_shows boolean NOT NULL DEFAULT true,
  ADD COLUMN remind_day_before boolean NOT NULL DEFAULT true,
  ADD COLUMN remind_same_day boolean NOT NULL DEFAULT true;
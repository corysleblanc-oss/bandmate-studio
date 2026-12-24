ALTER TABLE public.band_members
  ADD COLUMN remind_day_before_minutes integer NOT NULL DEFAULT 1080,
  ADD COLUMN remind_same_day_minutes integer NOT NULL DEFAULT 540;
COMMENT ON COLUMN public.band_members.remind_day_before_minutes IS 'Minutes after midnight, phone time, for the reminder the day before';
COMMENT ON COLUMN public.band_members.remind_same_day_minutes IS 'Minutes after midnight, phone time, for the reminder on the day';
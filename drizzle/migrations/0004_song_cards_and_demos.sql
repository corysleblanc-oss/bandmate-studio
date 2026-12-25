ALTER TABLE public.songs
  ADD COLUMN time_signature text,
  ADD COLUMN tuning text,
  ADD COLUMN capo integer,
  ADD COLUMN arrangement_notes text,
  ADD COLUMN lyrics text;

CREATE TABLE public.song_demos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id uuid NOT NULL REFERENCES public.songs(id) ON DELETE CASCADE,
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  title text NOT NULL,
  file_path text NOT NULL,
  mime text NOT NULL,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX song_demos_song_id_created_at_idx ON public.song_demos (song_id, created_at DESC);
CREATE INDEX song_demos_band_id_idx ON public.song_demos (band_id);

GRANT SELECT, INSERT, DELETE ON public.song_demos TO authenticated;
GRANT ALL ON public.song_demos TO service_role;

ALTER TABLE public.song_demos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read demos" ON public.song_demos
  FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));

CREATE POLICY "Members add demos" ON public.song_demos
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND band_id IN (SELECT public.user_band_ids())
    AND song_id IN (SELECT id FROM public.songs WHERE band_id = song_demos.band_id)
  );

CREATE POLICY "Members remove demos" ON public.song_demos
  FOR DELETE TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));
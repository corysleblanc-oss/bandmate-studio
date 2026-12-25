ALTER TABLE public.songs
  ADD COLUMN stem_status text NOT NULL DEFAULT 'none' CHECK (stem_status IN ('none', 'queued', 'splitting', 'ready', 'failed')),
  ADD COLUMN stem_error text,
  ADD COLUMN stem_job_id uuid,
  ADD COLUMN stems_ready_at timestamptz;

CREATE TABLE public.song_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  song_id uuid REFERENCES public.songs(id) ON DELETE SET NULL,
  started_by uuid NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'done', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX song_splits_band_idx ON public.song_splits (band_id, created_at DESC);
CREATE INDEX song_splits_song_idx ON public.song_splits (song_id);
CREATE INDEX song_splits_created_idx ON public.song_splits (created_at DESC);
GRANT SELECT ON public.song_splits TO authenticated;
GRANT ALL ON public.song_splits TO service_role;
ALTER TABLE public.song_splits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their band's splits" ON public.song_splits FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));

-- How many splits count against this month's limits: finished ones, and ones still running (a run that has
-- been silent for half an hour is taken as lost and stops counting).
CREATE OR REPLACE FUNCTION public.split_allowance(_band uuid)
RETURNS TABLE (band_used integer, band_limit integer, all_used integer, all_limit integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.band_members m WHERE m.band_id = _band AND m.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'not a member of this band' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT
    count(*) FILTER (WHERE s.band_id = _band)::integer,
    15,
    count(*)::integer,
    100
  FROM public.song_splits s
  WHERE s.created_at >= date_trunc('month', now())
    AND (s.status = 'done' OR (s.status = 'running' AND s.created_at > now() - interval '30 minutes'));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.split_allowance(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.split_allowance(uuid) TO authenticated, service_role;

-- Starts a split for a song when the caller is in its band and the limits allow it. Answers
-- {ok: true, job_id, band_id, file_path} or {ok: false, reason}.
CREATE OR REPLACE FUNCTION public.start_song_split(_song uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  song record;
  band_count integer;
  all_count integer;
  job uuid;
BEGIN
  SELECT s.id, s.band_id, s.file_path, s.duration_seconds, s.stem_status, s.stem_job_id
    INTO song
    FROM public.songs s
    WHERE s.id = _song
      AND EXISTS (SELECT 1 FROM public.band_members m WHERE m.band_id = s.band_id AND m.user_id = auth.uid())
    FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;
  IF song.stem_status = 'ready' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_split');
  END IF;
  IF song.stem_status IN ('queued', 'splitting') AND EXISTS (
    SELECT 1 FROM public.song_splits p
    WHERE p.id = song.stem_job_id AND p.status = 'running' AND p.created_at > now() - interval '30 minutes'
  ) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'in_progress');
  END IF;
  IF song.duration_seconds IS NOT NULL AND song.duration_seconds > 600 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'too_long');
  END IF;

  -- One start at a time, so two taps at once cannot both slip under a limit.
  PERFORM pg_advisory_xact_lock(hashtext('public.song_splits'));
  UPDATE public.song_splits p SET status = 'failed', finished_at = now()
    WHERE p.song_id = _song AND p.status = 'running';
  SELECT count(*) FILTER (WHERE p.band_id = song.band_id), count(*)
    INTO band_count, all_count
    FROM public.song_splits p
    WHERE p.created_at >= date_trunc('month', now())
      AND (p.status = 'done' OR (p.status = 'running' AND p.created_at > now() - interval '30 minutes'));
  IF band_count >= 15 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'band_limit');
  END IF;
  IF all_count >= 100 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'app_limit');
  END IF;

  INSERT INTO public.song_splits (band_id, song_id, started_by)
    VALUES (song.band_id, _song, auth.uid())
    RETURNING id INTO job;
  UPDATE public.songs s
    SET stem_status = 'queued', stem_error = NULL, stem_job_id = job, stems_ready_at = NULL
    WHERE s.id = _song;
  RETURN jsonb_build_object('ok', true, 'job_id', job, 'band_id', song.band_id, 'file_path', song.file_path);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.start_song_split(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.start_song_split(uuid) TO authenticated, service_role;
CREATE TABLE public.bands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  invite_code text NOT NULL UNIQUE,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.bands TO authenticated;
GRANT ALL ON public.bands TO service_role;
ALTER TABLE public.bands ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.band_members (
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  display_name text NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (band_id, user_id)
);
CREATE INDEX band_members_user_idx ON public.band_members (user_id, band_id);
GRANT SELECT, UPDATE, DELETE ON public.band_members TO authenticated;
GRANT ALL ON public.band_members TO service_role;
ALTER TABLE public.band_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.user_band_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$ SELECT band_id FROM public.band_members WHERE user_id = auth.uid() $$;
REVOKE EXECUTE ON FUNCTION public.user_band_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.user_band_ids() TO authenticated, service_role;

CREATE POLICY "Members read their bands" ON public.bands FOR SELECT TO authenticated
  USING (id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members read bandmates" ON public.band_members FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members rename themselves" ON public.band_members FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Members leave" ON public.band_members FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.create_band(band_name text, member_name text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_id uuid;
  code text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  LOOP
    code := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.bands WHERE invite_code = code);
  END LOOP;
  INSERT INTO public.bands (name, invite_code, created_by) VALUES (band_name, code, auth.uid()) RETURNING id INTO new_id;
  INSERT INTO public.band_members (band_id, user_id, display_name) VALUES (new_id, auth.uid(), member_name);
  RETURN new_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_band(text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_band(text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.join_band(code text, member_name text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  found_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT id INTO found_id FROM public.bands WHERE invite_code = upper(trim(code));
  IF found_id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.band_members (band_id, user_id, display_name) VALUES (found_id, auth.uid(), member_name)
    ON CONFLICT (band_id, user_id) DO UPDATE SET display_name = EXCLUDED.display_name;
  RETURN found_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.join_band(text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_band(text, text) TO authenticated, service_role;

CREATE TABLE public.availability (
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  day date NOT NULL,
  status text NOT NULL CHECK (status IN ('free', 'busy')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (band_id, day, user_id)
);
CREATE INDEX availability_user_idx ON public.availability (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.availability TO authenticated;
GRANT ALL ON public.availability TO service_role;
ALTER TABLE public.availability ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read availability" ON public.availability FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members add own availability" ON public.availability FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members change own availability" ON public.availability FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()) AND band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members clear own availability" ON public.availability FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.day_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  day date NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX day_notes_band_day_idx ON public.day_notes (band_id, day);
GRANT SELECT, INSERT, DELETE ON public.day_notes TO authenticated;
GRANT ALL ON public.day_notes TO service_role;
ALTER TABLE public.day_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read notes" ON public.day_notes FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members add notes" ON public.day_notes FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members delete own notes" ON public.day_notes FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.band_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  day date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('practice', 'show')),
  title text NOT NULL,
  start_time text,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX band_events_band_day_idx ON public.band_events (band_id, day);
GRANT SELECT, INSERT, DELETE ON public.band_events TO authenticated;
GRANT ALL ON public.band_events TO service_role;
ALTER TABLE public.band_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read events" ON public.band_events FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members add events" ON public.band_events FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members remove events" ON public.band_events FOR DELETE TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));

CREATE TABLE public.songs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  title text NOT NULL,
  file_path text NOT NULL,
  mime text NOT NULL,
  uploaded_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  duration_seconds double precision,
  song_key text,
  key_changes jsonb NOT NULL DEFAULT '[]'::jsonb,
  bpm double precision,
  tempo_map jsonb NOT NULL DEFAULT '[]'::jsonb,
  click_path text,
  analyzed_at timestamptz
);
CREATE INDEX songs_band_idx ON public.songs (band_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.songs TO authenticated;
GRANT ALL ON public.songs TO service_role;
ALTER TABLE public.songs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read songs" ON public.songs FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members add songs" ON public.songs FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = (SELECT auth.uid()) AND band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members update songs" ON public.songs FOR UPDATE TO authenticated
  USING (band_id IN (SELECT public.user_band_ids())) WITH CHECK (band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members remove songs" ON public.songs FOR DELETE TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));

CREATE TABLE public.media_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('artwork', 'video', 'lyrics', 'file')),
  title text NOT NULL,
  body text,
  file_path text,
  mime text,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX media_items_band_idx ON public.media_items (band_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.media_items TO authenticated;
GRANT ALL ON public.media_items TO service_role;
ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read media" ON public.media_items FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members add media" ON public.media_items FOR INSERT TO authenticated
  WITH CHECK (created_by = (SELECT auth.uid()) AND band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members update media" ON public.media_items FOR UPDATE TO authenticated
  USING (band_id IN (SELECT public.user_band_ids())) WITH CHECK (band_id IN (SELECT public.user_band_ids()));
CREATE POLICY "Members remove media" ON public.media_items FOR DELETE TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));
ALTER TABLE public.band_members ADD COLUMN selected_at timestamptz NOT NULL DEFAULT now();

UPDATE public.band_members SET selected_at = joined_at WHERE selected_at <> joined_at;

CREATE INDEX band_members_user_selected_idx ON public.band_members (user_id, selected_at DESC);

CREATE OR REPLACE FUNCTION public.join_band(code text, member_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  found_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT id INTO found_id FROM public.bands WHERE invite_code = upper(trim(code));
  IF found_id IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.band_members (band_id, user_id, display_name) VALUES (found_id, auth.uid(), member_name)
    ON CONFLICT (band_id, user_id) DO UPDATE SET display_name = EXCLUDED.display_name, selected_at = now();
  RETURN found_id;
END $function$;
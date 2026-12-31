CREATE TABLE public.band_payouts (
  band_id uuid PRIMARY KEY REFERENCES public.bands(id) ON DELETE CASCADE,
  stripe_account_id text NOT NULL UNIQUE,
  ready boolean NOT NULL DEFAULT false,
  time_zone text NOT NULL DEFAULT 'UTC',
  started_by uuid NOT NULL,
  checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.band_payouts TO authenticated;
GRANT ALL ON public.band_payouts TO service_role;
ALTER TABLE public.band_payouts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their band's payouts" ON public.band_payouts
  FOR SELECT TO authenticated USING (band_id IN (SELECT public.user_band_ids()));

CREATE TABLE public.band_tips (
  stripe_session_id text PRIMARY KEY,
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  amount_cents integer NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 100000000),
  paid_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX band_tips_band_id_idx ON public.band_tips (band_id, paid_at DESC);
GRANT SELECT ON public.band_tips TO authenticated;
GRANT ALL ON public.band_tips TO service_role;
ALTER TABLE public.band_tips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read their band's tips" ON public.band_tips
  FOR SELECT TO authenticated USING (band_id IN (SELECT public.user_band_ids()));

-- Logs one paid tip and adds it to the band's money list; a tip already logged changes nothing.
CREATE FUNCTION public.record_tip(_session text, _band uuid, _amount integer, _paid timestamptz)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  _zone text;
  _added integer;
BEGIN
  INSERT INTO public.band_tips (stripe_session_id, band_id, amount_cents, paid_at)
  VALUES (_session, _band, _amount, _paid)
  ON CONFLICT (stripe_session_id) DO NOTHING;
  GET DIAGNOSTICS _added = ROW_COUNT;
  IF _added = 0 THEN
    RETURN false;
  END IF;
  SELECT z.name INTO _zone
  FROM public.band_payouts p
  JOIN pg_catalog.pg_timezone_names z ON z.name = p.time_zone
  WHERE p.band_id = _band;
  INSERT INTO public.band_ledger (band_id, kind, amount_cents, category, note, entry_date, created_by)
  VALUES (_band, 'income', _amount, 'Tips', 'Tip jar', (_paid AT TIME ZONE coalesce(_zone, 'UTC'))::date,
          '00000000-0000-0000-0000-000000000000');
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.record_tip(text, uuid, integer, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_tip(text, uuid, integer, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.public_tip_page(_slug text)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT jsonb_build_object(
    'band_name', b.name,
    'slug', t.slug,
    'amounts_cents', to_jsonb(t.amounts_cents),
    'links', t.links,
    'thank_you', t.thank_you,
    'tips_open', EXISTS (SELECT 1 FROM public.band_payouts p WHERE p.band_id = t.band_id AND p.ready)
  )
  FROM public.band_tip_pages t
  JOIN public.bands b ON b.id = t.band_id
  WHERE t.slug = _slug
$$;
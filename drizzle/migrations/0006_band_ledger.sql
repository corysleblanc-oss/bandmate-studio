CREATE TABLE public.band_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  band_id uuid NOT NULL REFERENCES public.bands(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('income', 'expense')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0 AND amount_cents <= 100000000),
  category text NOT NULL CHECK (char_length(category) BETWEEN 1 AND 40),
  note text CHECK (note IS NULL OR char_length(note) <= 200),
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX band_ledger_band_date_idx ON public.band_ledger (band_id, entry_date DESC, created_at DESC);

GRANT SELECT, INSERT, DELETE ON public.band_ledger TO authenticated;
GRANT ALL ON public.band_ledger TO service_role;

ALTER TABLE public.band_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read their band's ledger" ON public.band_ledger
  FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));

CREATE POLICY "Members add to their band's ledger" ON public.band_ledger
  FOR INSERT TO authenticated
  WITH CHECK (band_id IN (SELECT public.user_band_ids()) AND created_by = auth.uid());

CREATE POLICY "Members remove from their band's ledger" ON public.band_ledger
  FOR DELETE TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));

-- Totals over every entry the caller may see; runs as the caller, so the policies above apply.
CREATE FUNCTION public.ledger_totals(_band uuid, _from date, _to date)
RETURNS json
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT json_build_object(
    'balance_cents', COALESCE(SUM(CASE WHEN kind = 'income' THEN amount_cents ELSE -amount_cents END), 0),
    'month_in_cents', COALESCE(SUM(amount_cents) FILTER (WHERE kind = 'income' AND entry_date >= _from AND entry_date < _to), 0),
    'month_out_cents', COALESCE(SUM(amount_cents) FILTER (WHERE kind = 'expense' AND entry_date >= _from AND entry_date < _to), 0),
    'entries', COUNT(*)
  )
  FROM public.band_ledger
  WHERE band_id = _band;
$$;

REVOKE ALL ON FUNCTION public.ledger_totals(uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ledger_totals(uuid, date, date) TO authenticated, service_role;
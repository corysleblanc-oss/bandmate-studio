DROP POLICY "Members add to their band's ledger" ON public.band_ledger;
CREATE POLICY "Members add to their band's ledger" ON public.band_ledger
  FOR INSERT TO authenticated
  WITH CHECK (band_id IN (SELECT public.user_band_ids()) AND created_by = (SELECT auth.uid()));
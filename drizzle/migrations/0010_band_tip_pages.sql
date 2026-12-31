CREATE TABLE public.band_tip_pages (
  band_id uuid PRIMARY KEY REFERENCES public.bands(id) ON DELETE CASCADE,
  slug text NOT NULL,
  thank_you text,
  amounts_cents integer[] NOT NULL DEFAULT '{500,1000,2000}',
  links jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT band_tip_pages_slug_format CHECK (slug ~ '^[a-z0-9]([a-z0-9-]{1,28})[a-z0-9]$'),
  CONSTRAINT band_tip_pages_amounts_count CHECK (cardinality(amounts_cents) BETWEEN 1 AND 4)
);

CREATE UNIQUE INDEX band_tip_pages_slug_key ON public.band_tip_pages (slug);

GRANT SELECT, INSERT, UPDATE ON public.band_tip_pages TO authenticated;
GRANT ALL ON public.band_tip_pages TO service_role;

ALTER TABLE public.band_tip_pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read their tip page" ON public.band_tip_pages
  FOR SELECT TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()));

CREATE POLICY "Members create their tip page" ON public.band_tip_pages
  FOR INSERT TO authenticated
  WITH CHECK (band_id IN (SELECT public.user_band_ids()) AND updated_by = (SELECT auth.uid()));

CREATE POLICY "Members change their tip page" ON public.band_tip_pages
  FOR UPDATE TO authenticated
  USING (band_id IN (SELECT public.user_band_ids()))
  WITH CHECK (band_id IN (SELECT public.user_band_ids()) AND updated_by = (SELECT auth.uid()));
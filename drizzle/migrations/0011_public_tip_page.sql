CREATE FUNCTION public.public_tip_page(_slug text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'band_name', b.name,
    'slug', t.slug,
    'amounts_cents', to_jsonb(t.amounts_cents),
    'links', t.links
  )
  FROM public.band_tip_pages t
  JOIN public.bands b ON b.id = t.band_id
  WHERE t.slug = _slug
$$;

REVOKE EXECUTE ON FUNCTION public.public_tip_page(text) FROM public;
GRANT EXECUTE ON FUNCTION public.public_tip_page(text) TO anon, authenticated, service_role;
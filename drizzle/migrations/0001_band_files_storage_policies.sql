CREATE POLICY "Band members read band files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'band-files' AND (storage.foldername(name))[1] IN (SELECT public.user_band_ids()::text));
CREATE POLICY "Band members upload band files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'band-files' AND (storage.foldername(name))[1] IN (SELECT public.user_band_ids()::text));
CREATE POLICY "Band members replace band files" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'band-files' AND (storage.foldername(name))[1] IN (SELECT public.user_band_ids()::text))
  WITH CHECK (bucket_id = 'band-files' AND (storage.foldername(name))[1] IN (SELECT public.user_band_ids()::text));
CREATE POLICY "Band members delete band files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'band-files' AND (storage.foldername(name))[1] IN (SELECT public.user_band_ids()::text));
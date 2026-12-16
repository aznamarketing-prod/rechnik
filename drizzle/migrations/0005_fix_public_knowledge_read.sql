DROP POLICY IF EXISTS "public reads published" ON public.seo_content;

CREATE POLICY "anon reads published"
  ON public.seo_content FOR SELECT TO anon
  USING (is_published);

CREATE POLICY "authenticated reads published or admin all"
  ON public.seo_content FOR SELECT TO authenticated
  USING (is_published OR public.has_role(auth.uid(), 'admin'::public.app_role));

GRANT SELECT ON public.seo_content TO anon;
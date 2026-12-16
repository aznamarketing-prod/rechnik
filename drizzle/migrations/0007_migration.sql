CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id IS NOT NULL AND _user_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

DROP POLICY IF EXISTS "anyone submits anonymous feedback" ON public.user_feedback;
CREATE POLICY "anyone submits anonymous feedback" ON public.user_feedback
FOR INSERT TO anon, authenticated
WITH CHECK (
  category IN ('praise','validation_issue','generator_issue','missing_feature','bug_other')
  AND char_length(message) BETWEEN 3 AND 1000
  AND context_screen ~ '^[a-z0-9_]{1,40}$'
);
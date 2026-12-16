CREATE TABLE public.user_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('praise','validation_issue','generator_issue','missing_feature','bug_other')),
  message text NOT NULL CHECK (char_length(btrim(message)) >= 3 AND char_length(message) <= 1000),
  context_screen text NOT NULL DEFAULT 'allgemein' CHECK (context_screen ~ '^[a-z0-9_]{1,40}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT INSERT ON public.user_feedback TO anon, authenticated;
GRANT SELECT, DELETE ON public.user_feedback TO authenticated;
GRANT ALL ON public.user_feedback TO service_role;

ALTER TABLE public.user_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anyone submits anonymous feedback" ON public.user_feedback
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "admins read feedback" ON public.user_feedback
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins delete feedback" ON public.user_feedback
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.guard_user_feedback()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  NEW.created_at := now();
  IF (SELECT count(*) FROM public.user_feedback WHERE created_at > now() - interval '1 minute') >= 20 THEN
    RAISE EXCEPTION 'feedback_rate_limited' USING ERRCODE = 'P0001';
  END IF;
  DELETE FROM public.user_feedback WHERE created_at < now() - interval '12 months';
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_user_feedback() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER user_feedback_guard BEFORE INSERT ON public.user_feedback
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_feedback();

CREATE INDEX user_feedback_created_at_idx ON public.user_feedback (created_at DESC);
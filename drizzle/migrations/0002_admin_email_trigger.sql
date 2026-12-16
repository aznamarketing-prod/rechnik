CREATE OR REPLACE FUNCTION public.handle_admin_user_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF lower(NEW.email) = 'info@azna-marketing.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_admin_user_assignment() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_assign_admin ON auth.users;
CREATE TRIGGER on_auth_user_assign_admin AFTER INSERT OR UPDATE OF email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_admin_user_assignment();
INSERT INTO public.user_roles (user_id, role)
  SELECT id, 'admin' FROM auth.users WHERE lower(email) = 'info@azna-marketing.com'
  ON CONFLICT DO NOTHING;
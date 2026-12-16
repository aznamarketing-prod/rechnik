CREATE OR REPLACE FUNCTION public.handle_admin_user_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF lower(NEW.email) = 'info@azna-marketing.com' AND NEW.email_confirmed_at IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  ELSIF TG_OP = 'UPDATE' THEN
    DELETE FROM public.user_roles WHERE user_id = NEW.id AND role = 'admin';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_admin_user_assignment() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_assign_admin ON auth.users;
CREATE TRIGGER on_auth_user_assign_admin AFTER INSERT OR UPDATE OF email, email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_admin_user_assignment();
DELETE FROM public.user_roles r USING auth.users u
  WHERE r.user_id = u.id AND r.role = 'admin'
    AND (lower(u.email) <> 'info@azna-marketing.com' OR u.email_confirmed_at IS NULL);
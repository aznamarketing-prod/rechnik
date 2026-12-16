REVOKE EXECUTE ON FUNCTION public.claim_first_admin() FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.claim_first_admin() IS 'DEPRECATED: admins are provisioned explicitly via user_roles';
ALTER FUNCTION public.has_role(uuid, public.app_role) SET search_path = public, pg_temp;
ALTER FUNCTION public.increment_page_view(text) SET search_path = public, pg_temp;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_page_view(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_page_view(text) TO anon, authenticated;
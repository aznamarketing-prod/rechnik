create type public.app_role as enum ('admin');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

-- First signed-in user becomes admin; afterwards no-op.
create or replace function public.claim_first_admin()
returns boolean language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then return false; end if;
  if exists (select 1 from public.user_roles where role = 'admin') then
    return public.has_role(auth.uid(), 'admin');
  end if;
  insert into public.user_roles (user_id, role) values (auth.uid(), 'admin');
  return true;
end $$;
revoke all on function public.claim_first_admin() from public, anon;
grant execute on function public.claim_first_admin() to authenticated;

create table public.plan_interests (
  id uuid primary key default gen_random_uuid(),
  plan_id text not null check (plan_id in ('starter','business')),
  created_at timestamptz not null default now()
);
grant insert on public.plan_interests to anon, authenticated;
grant select on public.plan_interests to authenticated;
grant all on public.plan_interests to service_role;
alter table public.plan_interests enable row level security;
create policy "anyone registers interest" on public.plan_interests for insert to anon, authenticated with check (plan_id in ('starter','business'));
create policy "admins read interest" on public.plan_interests for select to authenticated using (public.has_role(auth.uid(),'admin'));

create table public.page_views (
  path text primary key,
  view_count bigint not null default 0,
  last_viewed_at timestamptz not null default now()
);
grant select on public.page_views to authenticated;
grant all on public.page_views to service_role;
alter table public.page_views enable row level security;
create policy "admins read views" on public.page_views for select to authenticated using (public.has_role(auth.uid(),'admin'));

create or replace function public.increment_page_view(page_path text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if page_path is null or length(page_path) > 200 or page_path !~ '^/[A-Za-z0-9/_-]*$' then return; end if;
  insert into public.page_views (path, view_count, last_viewed_at) values (page_path, 1, now())
  on conflict (path) do update set view_count = page_views.view_count + 1, last_viewed_at = now();
end $$;
grant execute on function public.increment_page_view(text) to anon, authenticated;

create table public.seo_content (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('article','glossary')),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  meta_description text,
  summary text,
  content text not null default '',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.seo_content to anon, authenticated;
grant insert, update, delete on public.seo_content to authenticated;
grant all on public.seo_content to service_role;
alter table public.seo_content enable row level security;
create policy "public reads published" on public.seo_content for select to anon, authenticated using (is_published or public.has_role(auth.uid(),'admin'));
create policy "admins insert" on public.seo_content for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "admins update" on public.seo_content for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "admins delete" on public.seo_content for delete to authenticated using (public.has_role(auth.uid(),'admin'));
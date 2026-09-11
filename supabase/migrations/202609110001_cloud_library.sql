create schema if not exists private;

create table public.allowed_users (
  email text primary key check (email = lower(email)),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.allowed_users enable row level security;
revoke all on table public.allowed_users from anon, authenticated;

create or replace function private.current_user_is_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.allowed_users
    where email = lower(coalesce((select auth.jwt()->>'email'), ''))
      and active
  );
$$;

revoke all on function private.current_user_is_allowed() from public;
grant execute on function private.current_user_is_allowed() to authenticated;

create or replace function public.is_current_user_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.allowed_users
    where email = lower(coalesce((select auth.jwt()->>'email'), ''))
      and active
  );
$$;

revoke all on function public.is_current_user_allowed() from public;
grant execute on function public.is_current_user_allowed() to authenticated;

create or replace function public.hook_restrict_signup_to_allowlist(input jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  candidate_email text := lower(coalesce(input->'user'->>'email', ''));
  candidate_provider text := coalesce(input->'user'->'app_metadata'->>'provider', '');
begin
  if candidate_provider <> 'google' then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Only Google sign-in is allowed.'
    ));
  end if;

  if not exists (
    select 1 from public.allowed_users
    where email = candidate_email and active
  ) then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'This Google account is not allowed.'
    ));
  end if;

  return '{}'::jsonb;
end;
$$;

revoke all on function public.hook_restrict_signup_to_allowlist(jsonb) from public, anon, authenticated;
grant execute on function public.hook_restrict_signup_to_allowlist(jsonb) to supabase_auth_admin;
grant select on table public.allowed_users to supabase_auth_admin;

create table public.projects (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  genre text not null,
  style text not null,
  world_setting text not null default '',
  main_plot text not null default '',
  chapter_outline text not null default '',
  writing_language text not null check (writing_language in ('zh-Hant', 'en')),
  created_at_ms bigint not null,
  updated_at_ms bigint not null
);

create index projects_user_updated_idx on public.projects (user_id, updated_at_ms desc);

create or replace function public.prevent_project_language_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.writing_language is distinct from old.writing_language then
    raise exception 'writing_language is immutable';
  end if;
  return new;
end;
$$;

create trigger projects_immutable_writing_language
before update on public.projects
for each row execute function public.prevent_project_language_change();

alter table public.projects enable row level security;
grant select, insert, update, delete on table public.projects to authenticated;

create policy projects_select_own on public.projects
for select to authenticated
using ((select auth.uid()) is not null and user_id = (select auth.uid()) and (select private.current_user_is_allowed()));

create policy projects_insert_own on public.projects
for insert to authenticated
with check ((select auth.uid()) is not null and user_id = (select auth.uid()) and (select private.current_user_is_allowed()));

create policy projects_update_own on public.projects
for update to authenticated
using ((select auth.uid()) is not null and user_id = (select auth.uid()) and (select private.current_user_is_allowed()))
with check (user_id = (select auth.uid()) and (select private.current_user_is_allowed()));

create policy projects_delete_own on public.projects
for delete to authenticated
using ((select auth.uid()) is not null and user_id = (select auth.uid()) and (select private.current_user_is_allowed()));

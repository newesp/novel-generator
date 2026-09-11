create table public.llm_profiles (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  provider text not null check (provider = 'custom'),
  base_url text not null check (base_url ~ '^https://'),
  model text not null check (char_length(model) between 1 and 120),
  temperature double precision not null check (temperature between 0 and 2),
  max_tokens integer not null check (max_tokens between 1 and 128000),
  timeout_sec integer not null check (timeout_sec between 30 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index llm_profiles_user_updated_idx on public.llm_profiles (user_id, updated_at desc);
alter table public.llm_profiles enable row level security;
grant select, insert, update, delete on table public.llm_profiles to authenticated;

create policy llm_profiles_select_own on public.llm_profiles
for select to authenticated
using (user_id = (select auth.uid()) and (select private.current_user_is_allowed()));

create policy llm_profiles_insert_own on public.llm_profiles
for insert to authenticated
with check (user_id = (select auth.uid()) and (select private.current_user_is_allowed()));

create policy llm_profiles_update_own on public.llm_profiles
for update to authenticated
using (user_id = (select auth.uid()) and (select private.current_user_is_allowed()))
with check (user_id = (select auth.uid()) and (select private.current_user_is_allowed()));

create policy llm_profiles_delete_own on public.llm_profiles
for delete to authenticated
using (user_id = (select auth.uid()) and (select private.current_user_is_allowed()));

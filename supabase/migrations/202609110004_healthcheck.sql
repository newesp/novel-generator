create table public.service_health (
  singleton boolean primary key default true check (singleton),
  label text not null default 'ok' check (label = 'ok')
);

insert into public.service_health (singleton, label)
values (true, 'ok')
on conflict (singleton) do nothing;

alter table public.service_health enable row level security;
revoke all on table public.service_health from public, anon, authenticated;

create or replace function public.check_service_health()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select label from public.service_health where singleton = true;
$$;

revoke all on function public.check_service_health() from public, anon, authenticated;
grant execute on function public.check_service_health() to service_role;

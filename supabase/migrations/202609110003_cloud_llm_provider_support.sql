alter table public.llm_profiles
drop constraint if exists llm_profiles_provider_check;

alter table public.llm_profiles
add constraint llm_profiles_provider_check
check (provider in ('custom', 'google', 'grok', 'anthropic'));

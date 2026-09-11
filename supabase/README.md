# Supabase cloud library setup

This directory contains the hosted Web library schema. It has not been applied to a live project by repository changes alone.

1. Create a Supabase Free project and apply the migrations with the Supabase CLI or SQL editor.
2. Insert lower-case Google account emails into `public.allowed_users` using an administrator connection.
3. In Authentication > Hooks, enable the Before User Created hook and select `public.hook_restrict_signup_to_allowlist`.
4. Enable only the Google provider and configure its OAuth client and callback URL.
5. Add the Vercel production and preview origins to the Supabase redirect allow list.
6. Configure `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY` in Vercel. These identify the public Supabase client; do not use a service-role key for any of them.
7. Configure `LLM_PROXY_ALLOWED_HOSTS` with the exact provider hostnames the operator accepts. The built-in default covers OpenAI, xAI, Anthropic, and Google Gemini. Custom OpenAI-compatible endpoints must be added explicitly.
8. Configure server-only `SUPABASE_SECRET_KEY` and `CRON_SECRET` for `/api/health`. Never prefix either value with `VITE_`.

For local cloud testing, use `vercel dev` so `/api/llm-proxy` is available. The Vite-only development server still provides the legacy local-library proxy and does not emulate Vercel Functions.

Removing an email from the allowlist blocks its database access immediately through RLS. Existing Auth users remain until the later account-deletion slice is implemented.

`public.llm_profiles` contains provider, endpoint, model, and generation parameters only. API keys are sent in the body of an authenticated, no-store connection-test request and are never inserted into Supabase.

`vercel.json` runs `/api/health` once daily at 03:00 UTC. It reads one fixed `service_health` row through a service-role-only function and creates no activity records. This can reduce idle time, but Supabase may still change or enforce Free-plan pausing independently.

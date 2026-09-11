# Supabase cloud library setup

This directory contains the hosted Web library schema. It has not been applied to a live project by repository changes alone.

1. Create a Supabase Free project and apply the migrations with the Supabase CLI or SQL editor.
2. Insert lower-case Google account emails into `public.allowed_users` using an administrator connection.
3. In Authentication > Hooks, enable the Before User Created hook and select `public.hook_restrict_signup_to_allowlist`.
4. Enable only the Google provider and configure its OAuth client and callback URL.
5. Add the Vercel production and preview origins to the Supabase redirect allow list.
6. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel. These identify the public Supabase client; do not expose a secret or service-role key as a `VITE_` variable.

Removing an email from the allowlist blocks its database access immediately through RLS. Existing Auth users remain until the later account-deletion slice is implemented.

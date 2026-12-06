# Supabase setup — TradeMind

## Apply the database schema

1. Open the Supabase project dashboard and select **SQL Editor**.
2. Review and run the complete contents of `supabase/schema.sql`.
3. In **Authentication → Providers**, enable Email authentication.
4. In **Authentication → URL Configuration**, set the Site URL to the production domain when it is ready.
5. Add the Vercel preview branch URL `https://trademind-git-feat-secure-supabase-foundation-reidoob5.vercel.app/**` to the Redirect URLs allow list (and add the final production domain when approved).
6. Keep email confirmation enabled in production.

The schema creates the profile, assessment, answer, result, risk-event, trading-session, journal, emotional-record, preferences and subscription tables. A trigger creates a basic profile, default preferences and a Free subscription row when a new Auth user is created.

## Environment variables

Set these in local `.env.local` and in Vercel Project Settings → Environment Variables:

- `VITE_SUPABASE_URL`: Supabase project URL (browser).
- `VITE_SUPABASE_ANON_KEY`: Supabase publishable/anon key (browser).
- `SUPABASE_URL`: same project URL for server functions.
- `SUPABASE_ANON_KEY`: publishable/anon key for server functions.

Never put `service_role`, secret keys, database passwords or provider secrets in a `VITE_*` variable, frontend code, commits, screenshots or chat messages. The service-role key bypasses RLS and is not required for browser access.

## Security model

- Every personal record carries an authenticated `user_id`.
- Row Level Security is enabled on all user data tables.
- User policies scope access to `auth.uid()`.
- Subscription rows are readable by their owner; writes must be performed by trusted server-side billing/webhook code.
- Methodology versions are readable by authenticated users and are not user-editable.
- No anonymous access policies are created.

RLS is a second layer, not a replacement for API authentication and input validation. The assessment API validates the bearer token with Supabase Auth, then uses the caller's token with the publishable key so RLS applies to every write. It stores the assessment, its seven answers, the computed result and any risk events. Do not use a service-role key in a client request.

## Important release note

This schema is the database foundation, not proof that the live Supabase project has been configured. The SQL must be applied to the intended Supabase project and the environment variables and Auth redirect URLs must be configured separately. Confirm those steps in the Supabase and Vercel dashboards before claiming production persistence is active.

## Product guardrails

Readiness scores and thresholds are product hypotheses, not clinically validated measures. The app is a reflection and risk-awareness tool; it is not a broker, does not execute trades, does not provide buy/sell signals and must not promise profitability. A blocker must always override a numeric score.

## Implemented account flows

The preview frontend supports email/password sign-up, sign-in, sign-out, password reset email and password update after the recovery link. Email confirmation may be required depending on the Supabase Auth setting. The account dashboard reads only the signed-in user's recent assessments; the database RLS policies enforce ownership.

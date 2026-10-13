# ErasmusLive — platform app

This is the new multi-tenant platform (org accounts, exchanges, participants,
schedules, files) — see the repo root `README.md` for the legacy single-file
polling/quiz tool, which is a completely separate deploy and untouched by this
app.

## Local setup

1. Create a Supabase project (supabase.com) and enable the Email auth
   provider.
2. Copy `.env.local.example` to `.env.local` and fill in the Supabase URL,
   anon key, and service role key from Project Settings → API.
3. Create a [Resend](https://resend.com) account, verify a sending domain,
   and add the API key + from-address to `.env.local`.
4. Apply the SQL in `supabase/migrations/` to your Supabase project (via the
   SQL editor, or `supabase db push` if you've linked the Supabase CLI).
5. `npm install && npm run dev`.

## Regenerating database types

`types/database.types.ts` is currently hand-written to match the first
migration. Once the Supabase project exists and the CLI is linked, replace it
with the real generated types:

```bash
npx supabase gen types typescript --project-id <project-ref> > types/database.types.ts
```

## Deployment

Deployed as a **separate Vercel project** from the legacy site, with Root
Directory set to `web`. Set the same environment variables from
`.env.local.example` in the Vercel project settings (production + preview).

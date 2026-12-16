# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

## Edge Functions runtime notes

The hosted Edge Runtime is Deno-based and does not provide every Node.js global: `Buffer`, for example, exists in local Deno but is `undefined` in production (`ReferenceError: Buffer is not defined`). Stay with Web-standard APIs: `Uint8Array`, `TextEncoder`/`TextDecoder`, `Blob`, `FormData`, `URL`, `fetch`, `AbortSignal.timeout()`. Environment variables are read through `process.env` in `src/config.ts`.

Useful commands:

- `supabase functions deploy telegram-webhook` — deploy the webhook function (`verify_jwt = false` is set in `config.toml`);
- `supabase logs --remote --service functions --since 15m --output-format text` — console logs of the deployed functions (`--service function-edge` shows invocations);
- `supabase secrets set --env-file supabase/functions/.env` — upload secrets to the linked project.

[Supabase](https://supabase.com) is an open source Postgres development platform.

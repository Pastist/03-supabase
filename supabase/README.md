# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

## Edge Functions runtime notes

The hosted Edge Runtime is Deno-based and does not provide every Node.js global: `Buffer`, for example, exists in local Deno but is `undefined` in production (`ReferenceError: Buffer is not defined`). Stay with Web-standard APIs: `Uint8Array`, `TextEncoder`/`TextDecoder`, `Blob`, `FormData`, `URL`, `fetch`, `AbortSignal.timeout()`. Environment variables are read through `process.env` in `src/config.ts`.

Useful commands (run from this `supabase/` folder):

- `deno task dev:start` — idempotent local launch (`scripts/dev.ts`): reuses the CloudPub tunnel, syncs `PUBLIC_URL` in `supabase/functions/.env`, starts the local stack and registers the Telegram webhook when the tunnel address changed (flags: `--restart`, `--no-webhook`);
- `deno task dev:up` / `deno task dev:down` — start / stop the local stack (the tunnel stays untouched on `dev:down`);
- `deno task dev:tunnel` / `dev:tunnel:ls` / `dev:tunnel:stop` — publish the local API through CloudPub (`clo`) and inspect the public URL;
- `deno task dev:webhook` — register the webhook and the command menu (`set-webhook` function);
- `deno task dev:fn` — serve functions with hot reload;
- `deno task test` — run the tests from `tests/` (`Deno.test`; the network is stubbed and the environment values are dummies); the run also type-checks the code;
- `.github/workflows/ci.yml` — GitHub Actions matrix (ubuntu, macos, windows): `deno lint`, `deno check`, `deno task test`;
- `npx supabase functions deploy telegram-webhook set-webhook health` — deploy the functions (`verify_jwt = false` is set in `config.toml`);
- `supabase logs --remote --service functions --since 15m --output-format text` — console logs of the deployed functions (`--service function-edge` shows invocations);
- `supabase secrets set TELEGRAM_TOKEN=… WEBHOOK_SECRET=… WEATHER_API_KEY=… DEEPSEEK_API_KEY=… PUBLIC_URL=https://<project-ref>.supabase.co` — set the production secrets of the linked project (check them with `supabase secrets list`); `functions/.env` belongs to the development bot and is never uploaded to the hosted project.

The deployed project answers its liveness probe at `https://<project-ref>.supabase.co/functions/v1/health` (`{"ok":true}`).

[Supabase](https://supabase.com) is an open source Postgres development platform.

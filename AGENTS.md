# Architecture guidelines

These guidelines apply to `03-supabase` (Supabase Edge Functions, Deno) and its future development. It is intentionally a small three-layer architecture, not Clean Architecture.

## Naming

- File names are kebab-case: `telegram-api-client.ts`, `convert-currency-use-case.ts`.
- Exported objects stay camelCase (`telegramApiClient`, `convertCurrencyUseCase`) — they are identifiers.
- File names follow the scenario: `uc-<scenario>.puml` in `docs/use-cases/user/` → `<camelCaseScenario>UseCase` + `<camelCaseScenario>Presenter`.

## Layers

### supabase/functions/ (edge functions)

- `functions/telegram-webhook/index.ts` — `POST /functions/v1/telegram-webhook`: checks the method and the secret token (`X-Telegram-Bot-Api-Secret-Token`), acknowledges without handling an `update_id` already seen in the last 10 minutes (Telegram redelivers an update when an earlier attempt times out), calls `messageRouter.execute(update)` and always answers 200 (NFR-1); a wrong secret gets 401 (NFR-2). Updates without a new message are ignored by `messageRouter` (FR-1.4).
- `functions/set-webhook/index.ts` — registers `setWebhook()` on `<PUBLIC_URL>/functions/v1/telegram-webhook` and `setMyCommands()` with the command menu; idempotent.
- `functions/health/index.ts` — liveness probe: answers `{ "ok": true }` without JWT or API key (`verify_jwt = false` in `supabase/config.toml`).
- `functions/hello-world/index.ts` — public test function (`auth: "none"` in `withSupabase`).

### presentation/

- `presentation/message-router.ts` — `messageRouter`: the single routing point (FR-1); `execute(update)` reads `update.message`, determines the command by the first word, maps text arguments to the use case payload (`{ city }`, `{ amount, words }`, `{ category, extraWords }`, `{ breed }`) and calls the use case; unknown commands go to `unrecognizedMessageUseCase`.
- `presentation/convert-currency-presenter.ts` — `convertCurrencyPresenter`: `converted`, `unknownCurrency`, `ratesUnavailable`, `invalidRequest`.
- `presentation/get-weather-presenter.ts` — `getWeatherPresenter`: `weather`, `cityMissing`, `cityNotFound`, `quotaExceeded`, `weatherUnavailable`.
- `presentation/get-joke-presenter.ts` — `getJokePresenter`: `joke`, `noJokes`, `noJokesByWord`, `invalidRequest`, `jokesUnavailable`, `unavailable`.
- `presentation/get-dog-presenter.ts` — `getDogPresenter`: `dogPhoto(breedName)`, `dogUnavailable`, `sendPhotoFailed`.
- `presentation/telegram-command-menu.ts` — `telegramCommandMenu`: the shared Telegram command list used by the webhook and menu startup; the file also hosts `startGreetingPresenter` (`greeting`, `unavailable`). `/start` is intentionally not in the menu: Telegram sends it from the Start button on first entry, and `messageRouter` still routes it.
- `presentation/unrecognized-message-presenter.ts` — `unrecognizedMessagePresenter`: `hint`, `unavailable`.

### application/

- `application/convert-currency-use-case.ts` — `convertCurrencyUseCase`: validates `{ amount, words }` — splits the words into two currency codes through `cbrApiClient.resolveCurrency` (by «в»/«во» when present, otherwise by the first split where both sides resolve; Russian names, 3+ letter abbreviations and compound names are supported), gets the rate and picks the reply.
- `application/get-weather-use-case.ts` — `getWeatherUseCase`: validates `{ city }`, gets the weather and picks the reply.
- `application/get-joke-use-case.ts` — `getJokeUseCase`: validates `{ category, extraWords }` (any extra word is a wrong format, FR-2.5); treats a first word that is not a service category as a search word (non-Latin words are translated to English through DeepSeek, cached; skipped without a key), gets the joke, translates it to Russian (cached; skipped without a key) and picks the reply; a reply Telegram did not accept is retried once with `unavailable` (FR-2).
- `application/get-dog-use-case.ts` — `getDogUseCase`: resolves `{ breed }` through `dogBreeds.pathFor`, falls back to a random photo for an unknown breed (FR-2.5), downloads the photo through `dogApiClient.downloadPhoto` and sends it as a file; the caption names the breed from `dogBreeds.nameFor(photo.breed)` (FR-2.2).
- `application/dog-breeds.ts` — `dogBreeds`: the breed dictionary (data + lookup): `pathFor(text)` → Dog CEO path, `nameFor(breed)` → Russian caption; read only by `get-dog-use-case.ts`.
- `application/start-greeting-use-case.ts`, `application/unrecognized-message-use-case.ts` — simple replies; a reply Telegram did not accept is retried once with `unavailable` (FR-2, FR-4).

### adapters/

- `adapters/telegram-api-client.ts` — `telegramApiClient`: `sendMessage(chatId, text)` → `true`/`false` (errors are logged, not thrown), `sendPhoto(chatId, photo, caption)` (a ready file `{ bytes, contentType }` as multipart, or a URL; throws so the use case can reply with a hint), `setWebhook(url)`, `setMyCommands(commands)`; per-request timeouts (5 s, 20 s for a photo upload).
- `adapters/cbr-api-client.ts` — `cbrApiClient`: `resolveCurrency(text)` → ISO code (Russian names, declensions, abbreviations and compound names); `getRate(from, to)` → `{ date, rate }` from `XML_daily.asp` (windows-1251), cross-rate through RUB; the `UNKNOWN_CURRENCY` error carries `currency`.
- `adapters/weather-api-client.ts` — `weatherApiClient`: `getCurrentWeather(city)` → current weather from WeatherAPI.com (`lang=ru`); `CITY_NOT_FOUND` for an unknown city, `WEATHER_QUOTA` for HTTP 429.
- `adapters/joke-api-client.ts` — `jokeApiClient`: `isCategory(text)`, `getJoke(category, searchWord)` → `{ type: "single", text }` or `{ type: "twopart", setup, delivery }` (safe-mode, optional `contains` filter); only code `106` marks "nothing found" (`CATEGORY_NOT_FOUND`), any other error is a service failure.
- `adapters/dog-api-client.ts` — `dogApiClient`: `getRandomDogPhoto(breedPath)` → `{ imageUrl, breed }` from Dog CEO (15 s timeout, one retry on network errors); `breedPath` is the ready path from `dogBreeds.pathFor` (`corgi`, `terrier/yorkshire`), the `BREED_NOT_FOUND` error marks an unknown breed. `downloadPhoto(imageUrl)` → `{ bytes, contentType }` (a `Uint8Array`, not `Buffer`) downloads the image for the file upload.
- `adapters/deepseek-api-client.ts` — `deepseekApiClient`: `translate(text)` → Russian translation through DeepSeek (`deepseek-flash`, thinking disabled) and `translateWord(word)` → English word for the JokeAPI `contains` filter; translation is skipped when `DEEPSEEK_API_KEY` is missing.

`config.ts` exports one `config` object populated from `process.env` (secrets are supplied through `supabase/functions/.env` locally and Supabase secrets on the hosted project; never literal values): `telegramToken`, `webhookSecret`, `weatherApiKey`, `publicUrl` are required and checked on import; `deepseekApiKey` is optional.

## Dependencies

- `messageRouter` (in `presentation/`) is the single entry point into the application layer: the `telegram-webhook` function calls `messageRouter.execute(update)`, and it imports use cases and calls them with plain data objects.
- use cases import adapters and their own presenter (see Dependency exception); `get-dog-use-case.ts` also imports `dogBreeds` from `application/`.
- `telegramApiClient`, `config.ts` and the edge functions import the single `config` object and read the properties they need.

Do not introduce dependency inversion, interfaces, dependency injection or separate entity objects.

## Presenters

- One presenter per use case: `<scenario>Presenter` in `presentation/`.
- Methods are named by the business result (`converted`, `unknownCurrency`, `ratesUnavailable`, `invalidRequest`), take plain data and return a string.
- A presenter contains no I/O and no business decisions — only turning simple data into user-visible text copied from the specs.

## Implementation rules

- Use object literals for the architectural objects; do not use classes.
- Keep each object in its corresponding layer file and export it by name.
- Put behavior in the layer responsible for it: Telegram transport in the adapter, message behavior in the use case, routing in `presentation/`.
- Extend the existing objects rather than adding architectural layers or abstractions.
- Keep the `.ts` module format and explicit relative imports with the `.ts` extension (Deno).
- The hosted Edge Runtime is Deno-based and does not provide every Node.js global: `Buffer`, for example, exists in local Deno but is `undefined` in production. Stay with Web-standard APIs: `Uint8Array`, `TextEncoder`/`TextDecoder`, `Blob`, `FormData`, `URL`, `fetch`, `AbortSignal.timeout()`.
- Copy user-visible texts (greeting, format hints, error messages, default reply) verbatim from `docs/specs/*.md`; do not paraphrase them.
- Handle external-service failures inside the use case with a user reply, not a thrown error (NFR-1, NFR-3). `cbrApiClient` reports an unknown currency as an error with `code: "UNKNOWN_CURRENCY"` and `currency`; `weatherApiClient` reports an unknown city as `code: "CITY_NOT_FOUND"`.
- The echo reply and its 5-second delay are removed by FR-1.5; do not reintroduce them.

## Tests

- `supabase/tests/` holds `Deno.test` tests; run them from `supabase/` with `deno task test`.
- The tests make no network calls: `globalThis.fetch` is replaced by a stub that answers the CBR XML and records the text sent to `sendMessage`. `tests/test-env.ts` sets dummy environment values and is imported first, because `config.ts` checks them on import.
- A new scenario (or a new command in `message-router.ts`) comes with a test that pins the reply text copied from the spec (`docs/specs/*.md`), including the error replies.
- `deno task test` type-checks the code as well: run it before a deploy, because `deno lint` alone does not check types.
- The same `deno lint`, `deno check` and `deno task test` run in CI on ubuntu, macos and windows (`.github/workflows/ci.yml`).

## Dependency exception

- `application/` must not import from `presentation/`, with one temporary exception: a use case imports **its own** presenter.
- The exception disappears when presenters become ports (see Planned evolution). Until then the presenter stays free of I/O and business decisions, so the move is mechanical.

## Environments (dev and prod bots)

- Use separate Telegram bots and tokens for development and production. `supabase/functions/.env.example` describes the development bot's environment: copy it to `supabase/functions/.env` (gitignored), which holds only the development token, the development webhook secret, the API keys and the tunnel `PUBLIC_URL`; production secrets never leave the hosted project, and this file is never uploaded to it.
- Local development uses the **webhook** and the **CloudPub** tunnel: `deno task dev:start` (`scripts/dev.ts`) reuses the CloudPub endpoint, writes `PUBLIC_URL` to `supabase/functions/.env`, restarts the local stack only when the env file changed (or with `--restart`) and registers the Telegram webhook only when the tunnel address changed. Long polling is not used.
- Never combine the production token with a tunnel URL while production is live, because that would move production deliveries to the local machine.
- Other tasks (run from `supabase/`): `deno task dev:up` starts the minimal local stack, `deno task dev:down` stops the stack and the tunnel, `deno task dev:webhook` registers the webhook and the menu, `deno task dev:fn` serves functions with hot reload.
- The tunnel and webhook tasks are cross-platform: `scripts/dev.ts` runs `clo` through `Deno.Command` (arguments as a list, no shell) and calls the local `set-webhook` through `fetch`; the tasks only wrap its subcommands (`dev:tunnel` → `tunnel`, `dev:tunnel:stop` → `tunnel-stop`, `dev:webhook` → `webhook`), so only `deno`, `npx` and `clo` are needed.
- Deploy: `npx supabase functions deploy telegram-webhook` (and `set-webhook`, `health`); `verify_jwt = false` is set in `supabase/config.toml`. Production secrets are set one key at a time: `supabase secrets set TELEGRAM_TOKEN=… WEBHOOK_SECRET=… WEATHER_API_KEY=… DEEPSEEK_API_KEY=… PUBLIC_URL=https://<project-ref>.supabase.co` (check them with `supabase secrets list`); `supabase/functions/.env` belongs to the development bot, so `--env-file supabase/functions/.env` must never be used for the hosted project — it would upload the development token and the tunnel URL.
- `health` is the liveness probe of the hosted project: `https://<project-ref>.supabase.co/functions/v1/health`.

## Planned evolution

Compromises we consciously accept now:

- **Use cases know about Telegram.** A use case receives `chatId` and calls `telegramApiClient.sendMessage` itself, so it cannot be reused from a REST endpoint without Telegram.
- **`application → presentation` exception.** Each use case imports its own presenter (see Dependency exception); formatting of user-visible text lives in `presentation/`.
- **Plan.** Declare ports in `application/` (a presenter port and a message-sender port), implement them in the infrastructure layer, and replace `chatId` with a neutral `recipientId`. After that the exception and the Telegram dependency in use cases disappear.


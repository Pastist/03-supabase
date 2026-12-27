// The /start and default-reply scenarios, including the service-unavailable branch (FR-2, FR-4).
// Telegram is replaced by a stubbed fetch, so the tests make no network calls.
import "./test-env.ts";
import {assertEquals} from "jsr:@std/assert@^1";
import {messageRouter} from "../src/presentation/message-router.ts";

const GREETING_WITH_NAME = [
    "👋 Привет, Аня! Я умею конвертировать валюты, показывать погоду, шутить и присылать фото собак.",
    "Попробуй, например:",
    "/convert 100 USD EUR",
    "/weather Минск",
    "/joke programming",
    "/dog",
].join("\n");

const GREETING_WITHOUT_NAME = GREETING_WITH_NAME.replace("👋 Привет, Аня!", "👋 Привет!");

const DEFAULT_REPLY = [
    "Рад буду помочь, выбери команду:",
    "/convert <сумма> <из валюты> <в валюту> — конвертация, например /convert 100 USD EUR",
    "/weather <город> — погода сейчас, например /weather Минск",
    "/joke [категория] — шутка, например /joke programming",
    "/dog [порода] — фото собаки, например /dog корги",
].join("\n");

const UNAVAILABLE = "⚠️ Сервис сейчас недоступен, попробуй позже.";

interface Delivery {
    // How many messages Telegram accepts before it rejects them
    accepted: number;
    // The rejection is a network failure instead of an API error in `ok`
    throwOnFailure?: boolean;
}

// Runs one message through messageRouter and returns every text the use case tried to send.
const send = async (text: string, firstName?: string, delivery: Delivery = {accepted: 1}): Promise<string[]> => {
    const originalFetch = globalThis.fetch;
    const sent: string[] = [];

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

        if (!url.startsWith("https://api.telegram.org")) {
            throw new Error(`Unexpected request: ${url}`);
        }

        sent.push((JSON.parse(String(init?.body)) as {text: string}).text);

        if (sent.length <= delivery.accepted) {
            return Response.json({ok: true, result: {}});
        }

        if (delivery.throwOnFailure) {
            throw new Error("Telegram is unreachable");
        }

        // Telegram answers HTTP 200 with the API-level error in `ok`.
        return Response.json({ok: false, description: "Bad Request: chat not found"});
    }) as unknown as typeof fetch;

    try {
        await messageRouter.execute({
            update_id: 1,
            message: {
                chat: {id: 1},
                from: firstName === undefined ? undefined : {first_name: firstName},
                text,
            },
        });
    } finally {
        globalThis.fetch = originalFetch;
    }

    return sent;
};

Deno.test("/start: greets by the profile name — FR-2", async () => {
    assertEquals(await send("/start", "Аня"), [GREETING_WITH_NAME]);
});

Deno.test("/start: greets without a name — FR-2.1", async () => {
    assertEquals(await send("/start"), [GREETING_WITHOUT_NAME]);
});

Deno.test("default reply: every command is listed and /start is not — FR-4", async () => {
    assertEquals(await send("привет"), [DEFAULT_REPLY]);
});

Deno.test("/start: Telegram rejected the greeting — the service-unavailable reply is sent — AC-16", async () => {
    assertEquals(await send("/start", "Аня", {accepted: 0}), [GREETING_WITH_NAME, UNAVAILABLE]);
});

Deno.test("default reply: Telegram is unreachable — the service-unavailable reply is sent — AC-16", async () => {
    assertEquals(await send("привет", undefined, {accepted: 0, throwOnFailure: true}), [DEFAULT_REPLY, UNAVAILABLE]);
});

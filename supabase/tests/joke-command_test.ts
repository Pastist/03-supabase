// The /joke command: messageRouter → getJokeUseCase → presenters.
// JokeAPI and Telegram are replaced by a stubbed fetch, so the tests make no network calls.
// DEEPSEEK_API_KEY is empty (test-env.ts), so the jokes come without a translation (AC-14).
import "./test-env.ts";
import {assertEquals} from "jsr:@std/assert@^1";
import {messageRouter} from "../src/presentation/message-router.ts";

type JokeApiReply = "ok" | "noJokes" | "unreachable";

const FORMAT_HINT =
    "Формат: /joke, /joke <категория> или /joke <слово>\nНапример: /joke programming или /joke кот";

const INVALID_REQUEST = `🤔 Не понял запрос.\n${FORMAT_HINT}`;
const UNAVAILABLE = "⚠️ Сервис сейчас недоступен, попробуй позже.";

interface Scenario {
    jokeApi?: JokeApiReply;
    // How many messages Telegram accepts before it rejects them
    telegramAccepted?: number;
}

// Runs one message through messageRouter and returns every text the use case tried to send.
const send = async (text: string, scenario: Scenario = {}): Promise<string[]> => {
    const originalFetch = globalThis.fetch;
    const sent: string[] = [];
    const jokeApi = scenario.jokeApi ?? "ok";
    const telegramAccepted = scenario.telegramAccepted ?? 1;

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

        if (url.startsWith("https://v2.jokeapi.dev")) {
            if (jokeApi === "unreachable") {
                throw new Error("JokeAPI is unreachable");
            }
            if (jokeApi === "noJokes") {
                // Code 106 is how the service says "nothing found" (FR-2).
                return Response.json({error: true, code: 106, message: "No joke found"});
            }
            return Response.json({type: "single", joke: "Test joke"});
        }

        if (url.startsWith("https://api.telegram.org")) {
            sent.push((JSON.parse(String(init?.body)) as {text: string}).text);
            if (sent.length > telegramAccepted) {
                return Response.json({ok: false, description: "Bad Request: message is too long"});
            }
            return Response.json({ok: true, result: {}});
        }

        throw new Error(`Unexpected request: ${url}`);
    }) as unknown as typeof fetch;

    try {
        await messageRouter.execute({update_id: 1, message: {chat: {id: 1}, from: {first_name: "Аня"}, text}});
    } finally {
        globalThis.fetch = originalFetch;
    }

    return sent;
};

Deno.test("/joke: a joke without a translation — FR-2.2, FR-2.4, AC-14", async () => {
    assertEquals(await send("/joke programming"), ["😄 Test joke"]);
});

Deno.test("/joke: any extra word is a wrong format — FR-2.5, AC-7", async () => {
    assertEquals(await send("/joke programming please"), [INVALID_REQUEST]);
});

Deno.test("/joke: the category has no safe jokes — code 106, AC-6", async () => {
    assertEquals(await send("/joke programming", {jokeApi: "noJokes"}), [
        `❌ Не нашёл шуток в категории «programming».\n${FORMAT_HINT}`,
    ]);
});

Deno.test("/joke: JokeAPI is unavailable — AC-8", async () => {
    assertEquals(await send("/joke programming", {jokeApi: "unreachable"}), [
        "⚠️ Сервис шуток сейчас недоступен, попробуй позже.",
    ]);
});

Deno.test("/joke: Telegram rejected the reply — the service-unavailable reply is sent — AC-17", async () => {
    assertEquals(await send("/joke programming", {telegramAccepted: 0}), ["😄 Test joke", UNAVAILABLE]);
});

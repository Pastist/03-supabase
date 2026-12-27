// The /convert command: messageRouter → convertCurrencyUseCase → presenters.
// Telegram and the CBR are replaced by a stubbed fetch, so the tests make no network calls.
// Cases follow docs/specs/01-currency-exchange.md: FR-3, FR-3.4 and §8 (AC-5…AC-15).
import "./test-env.ts";
import {assertEquals} from "jsr:@std/assert@^1";
import {messageRouter} from "../src/presentation/message-router.ts";

// The CBR daily list as ASCII-only XML: the parser reads CharCode, Nominal, Value and the Date attribute.
const CBR_XML = [
    `<?xml version="1.0" encoding="windows-1251"?>`,
    `<ValCurs Date="10.11.2026" name="Foreign Currency Market">`,
    `<Valute ID="R01235"><NumCode>840</NumCode><CharCode>USD</CharCode><Nominal>1</Nominal><Value>90,0000</Value></Valute>`,
    `<Valute ID="R01239"><NumCode>978</NumCode><CharCode>EUR</CharCode><Nominal>1</Nominal><Value>100,0000</Value></Valute>`,
    `<Valute ID="R01090B"><NumCode>933</NumCode><CharCode>BYN</CharCode><Nominal>1</Nominal><Value>28,0000</Value></Valute>`,
    `<Valute ID="R01775"><NumCode>756</NumCode><CharCode>CHF</CharCode><Nominal>1</Nominal><Value>110,0000</Value></Valute>`,
    `</ValCurs>`,
].join("");

const FORMAT_HINT =
    "Формат: /convert <сумма> <из валюты> <в валюту>\nНапример: /convert 100 USD EUR или /convert 100 долларов в евро";

const INVALID_REQUEST = `🤔 Не понял запрос.\n${FORMAT_HINT}`;

interface CbrState {
    available: boolean;
}

// Runs one message through messageRouter with fetch replaced and returns the text sent to sendMessage.
const convert = async (text: string, state: CbrState = {available: true}): Promise<string> => {
    const originalFetch = globalThis.fetch;
    const sent: string[] = [];

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

        if (url.startsWith("https://www.cbr.ru")) {
            if (!state.available) {
                throw new Error("CBR is unreachable");
            }
            // ASCII-only XML, so the windows-1251 decoder reads it as is.
            return new Response(CBR_XML, {status: 200});
        }

        if (url.startsWith("https://api.telegram.org")) {
            sent.push((JSON.parse(String(init?.body)) as {text: string}).text);
            return Response.json({ok: true, result: {}});
        }

        throw new Error(`Unexpected request: ${url}`);
    }) as unknown as typeof fetch;

    try {
        await messageRouter.execute({update_id: 1, message: {chat: {id: 1}, from: {first_name: "Тест"}, text}});
    } finally {
        globalThis.fetch = originalFetch;
    }

    return sent.join("\n");
};

Deno.test("/convert: Russian names with «в» — AC-12, FR-3.4", async () => {
    assertEquals(
        await convert("/convert 100 долларов в евро"),
        "💱 100 USD = 90 EUR\nКурс на 2026-11-10: 1 USD = 0.9 EUR",
    );
});

Deno.test("/convert: ISO codes, case does not matter — AC-5, FR-3", async () => {
    assertEquals(
        await convert("/convert 100 usd eur"),
        "💱 100 USD = 90 EUR\nКурс на 2026-11-10: 1 USD = 0.9 EUR",
    );
});

Deno.test("/convert: @bot suffix and comma decimal separator — AC-6", async () => {
    assertEquals(
        await convert("/convert@MyBot 12,5 EUR RUB"),
        "💱 12.5 EUR = 1,250 RUB\nКурс на 2026-11-10: 1 EUR = 100 RUB",
    );
});

Deno.test("/convert: three-letter abbreviations — AC-13, FR-3.4", async () => {
    assertEquals(
        await convert("/convert 100 руб в долл"),
        "💱 100 RUB = 1.1111 USD\nКурс на 2026-11-10: 1 RUB = 0.01111 USD",
    );
});

Deno.test("/convert: compound currency name — AC-14, FR-3.4", async () => {
    assertEquals(
        await convert("/convert 100 бел руб в доллары"),
        "💱 100 BYN = 31.1111 USD\nКурс на 2026-11-10: 1 BYN = 0.31111 USD",
    );
});

Deno.test("/convert: «во» separator — FR-3.4", async () => {
    assertEquals(
        await convert("/convert 100 евро во франки"),
        "💱 100 EUR = 90.9091 CHF\nКурс на 2026-11-10: 1 EUR = 0.90909 CHF",
    );
});

Deno.test("/convert: extra spaces do not change the result — FR-1.3", async () => {
    assertEquals(
        await convert("  /convert   100   долларов   в   евро  "),
        "💱 100 USD = 90 EUR\nКурс на 2026-11-10: 1 USD = 0.9 EUR",
    );
});

Deno.test("/convert: the same currency gives the rate 1 — FR-3.3", async () => {
    assertEquals(
        await convert("/convert 250 USD USD"),
        "💱 250 USD = 250 USD\nКурс на 2026-11-10: 1 USD = 1 USD",
    );
});

Deno.test("/convert: ambiguous name is a wrong format — AC-15, FR-3.4", async () => {
    assertEquals(await convert("/convert 100 крон в доллары"), INVALID_REQUEST);
});

Deno.test("/convert: missing or wrong arguments — AC-7", async (t) => {
    const cases = ["/convert", "/convert 100", "/convert 100 USD", "/convert abc USD EUR", "/convert 0 USD EUR"];

    for (const text of cases) {
        await t.step(text, async () => {
            assertEquals(await convert(text), INVALID_REQUEST);
        });
    }
});

Deno.test("/convert: the CBR does not list the currency — AC-8", async () => {
    assertEquals(
        await convert("/convert 100 USD XXX"),
        `❌ Не знаю такую валюту (XXX).\n${FORMAT_HINT}`,
    );
});

Deno.test("/convert: the CBR is unavailable — AC-9", async () => {
    assertEquals(
        await convert("/convert 100 долларов в евро", {available: false}),
        "⚠️ Сервис курсов сейчас недоступен, попробуй позже.",
    );
});

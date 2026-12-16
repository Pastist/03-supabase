import type {TelegramMessage} from "../adapters/telegram-api-client.ts";
import {startGreetingUseCase} from "../application/start-greeting-use-case.ts";
import {convertCurrencyUseCase} from "../application/convert-currency-use-case.ts";
import {getWeatherUseCase} from "../application/get-weather-use-case.ts";
import {getJokeUseCase} from "../application/get-joke-use-case.ts";
import {getDogUseCase} from "../application/get-dog-use-case.ts";
import {unrecognizedMessageUseCase} from "../application/unrecognized-message-use-case.ts";

export async function routeMessage(message: TelegramMessage): Promise<void> {
    const chatId = message.chat.id;
    // "  /Convert@MyBot   100  usd eur " → command "/convert", args ["100", "usd", "eur"]
    const [firstWord = "", ...args] = (message.text ?? "").trim().split(/\s+/);
    const command = firstWord.toLowerCase().split("@")[0];
    const argsText = args.join(" ");

    switch (command) {
        case "/start":
            return startGreetingUseCase.execute({chatId, firstName: message.from?.first_name});
        case "/convert":
            return convertCurrencyUseCase.execute({chatId, ...parseConvertArgs(args)});
        case "/weather":
            return getWeatherUseCase.execute({chatId, city: argsText});
        case "/joke":
            return getJokeUseCase.execute({chatId, category: args[0], extraWords: Math.max(args.length - 1, 0)});
        case "/dog":
            return getDogUseCase.execute({chatId, breed: argsText});
        default:
            return unrecognizedMessageUseCase.execute({chatId});
    }
}

// ["12,5", "usd", "eur"] → {amount: 12.5, from: "usd", to: "eur"}; fields that do not fit the format are left out
function parseConvertArgs(args: string[]): {amount?: number; from?: string; to?: string} {
    if (args.length !== 3) {
        return {};
    }

    const [amountText, from, to] = args;
    const amount = /^\d+([.,]\d+)?$/.test(amountText!) ? Number(amountText!.replace(",", ".")) : undefined;

    return {amount, from, to};
}

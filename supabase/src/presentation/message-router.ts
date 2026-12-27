import type {TelegramUpdate} from "../adapters/telegram-api-client.ts";
import {convertCurrencyUseCase} from "../application/convert-currency-use-case.ts";
import {startGreetingUseCase} from "../application/start-greeting-use-case.ts";
import {unrecognizedMessageUseCase} from "../application/unrecognized-message-use-case.ts";
import {getWeatherUseCase} from "../application/get-weather-use-case.ts";
import {getJokeUseCase} from "../application/get-joke-use-case.ts";
import {getDogUseCase} from "../application/get-dog-use-case.ts";

// Поля, которые messageRouter передаёт сценарию: chatId и имя всегда, остальное — по команде.
interface RouteParams {
    chatId: number;
    firstName?: string;
    city?: string;
    amount?: number;
    words?: string[];
    category?: string;
    extraWords?: number;
    breed?: string;
}

type Payload = Omit<RouteParams, "chatId" | "firstName">;

interface CommandHandler {
    execute(params: RouteParams): Promise<void>;
}

const ROUTES = new Map<string, CommandHandler>([
    ["/start", startGreetingUseCase],
    ["/convert", convertCurrencyUseCase],
    ["/weather", getWeatherUseCase],
    ["/joke", getJokeUseCase],
    ["/dog", getDogUseCase],
]);

// FR-1.1–FR-1.3: команда определяется по первому слову, регистр и суффикс @имя_бота не важны.
const parseCommand = (text: string): {command: string; args: string} => {
    const [command = "", ...args] = text.trim().split(/\s+/);
    return {
        command: command.toLowerCase().replace(/@.+$/, ""),
        args: args.join(" "),
    };
};

// Приводит текст команды к тем же полям, что передаёт webhook-роутер.
const parsePayload = (command: string, args: string): Payload => {
    if (command === "/weather") {
        return {city: args};
    }

    if (command === "/convert") {
        // FR-3.4: the words after the amount hold both currencies, including compound names.
        const [amountText = "", ...words] = args.split(" ").filter(Boolean);
        const amount = /^\d+([.,]\d+)?$/.test(amountText)
            ? Number(amountText.replace(",", "."))
            : undefined;

        return {amount, words};
    }

    if (command === "/joke") {
        // FR-2.1/FR-2.5: the topic is the first word; extraWords counts the rest for the format hint.
        const words = args.split(" ").filter(Boolean);
        return {category: words[0], extraWords: Math.max(words.length - 1, 0)};
    }

    if (command === "/dog") {
        return {breed: args};
    }

    return {};
};

export const messageRouter = {
    // FR-1.4: обновления без нового сообщения игнорируются без ответа.
    async execute(update: TelegramUpdate): Promise<void> {
        const message = update?.message;

        if (!message) {
            return;
        }

        const text = typeof message.text === "string" ? message.text : "";
        const {command, args} = parseCommand(text);
        const useCase: CommandHandler = ROUTES.get(command) ?? unrecognizedMessageUseCase;

        await useCase.execute({
            chatId: message.chat.id,
            firstName: message.from?.first_name,
            ...parsePayload(command, args),
        });
    },
};

import {config} from "../config.ts";

// A hung Bot API request must not stall the webhook handler.
const REQUEST_TIMEOUT_MS = 5000;
// Uploading a photo is a bigger request; a slower link must not cut the reply.
const SEND_PHOTO_TIMEOUT_MS = 20000;

export interface TelegramMessage {
    chat: {id: number};
    from?: {first_name?: string};
    text?: string;
}

export interface TelegramUpdate {
    update_id: number;
    message?: TelegramMessage;
}

export interface TelegramCommand {
    command: string;
    description: string;
}

export interface TelegramPhotoFile {
    bytes: Uint8Array;
    contentType: string;
}

interface TelegramApiResponse {
    ok: boolean;
    description?: string;
}

export const telegramApiClient = {
    baseUrl: `https://api.telegram.org/bot${config.telegramToken}`,

    // Returns false when Telegram did not accept the message (HTTP error, API error in `ok`, timeout);
    // errors are logged, not thrown, so the use case can pick the reply.
    async sendMessage(chatId: number | string, text: string): Promise<boolean> {
        try {
            const response = await fetch(`${this.baseUrl}/sendMessage`, {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({chat_id: chatId, text}),
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });

            const result = (await response.json().catch(() => null)) as TelegramApiResponse | null;
            // Telegram can return HTTP 200 with an API-level error in `ok`.
            if (!response.ok || result?.ok === false) {
                console.error(`sendMessage failed: ${result?.description || `HTTP ${response.status}`}`);
                return false;
            }

            return true;
        } catch (error) {
            console.error("sendMessage failed:", (error as Error).message);
            return false;
        }
    },

    // Sends a photo with a caption: a ready file ({ bytes, contentType }) as multipart, or a URL.
    // Throws so the use case can reply with a hint.
    async sendPhoto(chatId: number | string, photo: string | TelegramPhotoFile, caption: string): Promise<void> {
        let body: FormData | string;
        let headers: Record<string, string> | undefined;

        if (typeof photo === "string") {
            body = JSON.stringify({chat_id: chatId, photo, caption});
            headers = {"Content-Type": "application/json"};
        } else {
            // Telegram does not fetch the image itself, so the reply does not depend on the image host.
            const form = new FormData();
            form.set("chat_id", String(chatId));
            form.set("caption", caption);
            form.set("photo", new Blob([photo.bytes as BlobPart], {type: photo.contentType}), "dog.jpg");
            body = form;
        }

        const response = await fetch(`${this.baseUrl}/sendPhoto`, {
            method: "POST",
            headers,
            body,
            signal: AbortSignal.timeout(SEND_PHOTO_TIMEOUT_MS),
        });

        const result = (await response.json().catch(() => null)) as TelegramApiResponse | null;
        // Telegram can return HTTP 200 with an API-level error in `ok`.
        if (!response.ok || !result?.ok) {
            throw new Error(`Telegram sendPhoto failed: ${result?.description || `HTTP ${response.status}`}`);
        }
    },

    // Registers the command list for the Telegram menu button and "/" autocomplete.
    async setMyCommands(commands: TelegramCommand[]): Promise<unknown> {
        const response = await fetch(`${this.baseUrl}/setMyCommands`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({commands}),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        const result = (await response.json().catch(() => null)) as TelegramApiResponse | null;
        // Telegram can return HTTP 200 with an API-level error in `ok`.
        if (!response.ok || !result?.ok) {
            throw new Error(`Telegram setMyCommands failed: ${result?.description || `HTTP ${response.status}`}`);
        }

        return result;
    },

    async setWebhook(webhookUrl: string): Promise<unknown> {
        const response = await fetch(`${this.baseUrl}/setWebhook`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({url: webhookUrl, secret_token: config.webhookSecret}),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        // Check HTTP status before parsing the Bot API response.
        if (!response.ok) {
            throw new Error(`Telegram setWebhook failed with HTTP ${response.status}`);
        }

        const result = (await response.json().catch(() => null)) as TelegramApiResponse | null;
        // Telegram can return HTTP 200 with an API-level error in `ok`.
        if (!result?.ok) {
            throw new Error(`Telegram rejected setWebhook: ${result?.description || "unknown error"}`);
        }

        return result;
    },
};

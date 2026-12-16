// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {withSupabase} from "jsr:@supabase/server@^1";
import {config} from "../../src/config.ts";
import type {TelegramUpdate} from "../../src/adapters/telegram-api-client.ts";
import {routeMessage} from "../../src/presentation/telegram-webhook-router.ts";

export default {
    fetch: withSupabase({
        auth: "none",
    }, async (req: Request) => {
        if (req.method !== "POST") {
            return Response.json({message: "Method Not Allowed"}, {status: 405});
        }
        if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== config.webhookSecret) {
            return Response.json({message: "Unauthorized"}, {status: 401});
        }

        const update: TelegramUpdate | null = await req.json().catch(() => null);

        // Edited messages, channel posts etc. are ignored without a reply
        if (update?.message) {
            try {
                await routeMessage(update.message);
            } catch (error) {
                console.error("Failed to handle update:", error);
            }
        }

        // Always 200, otherwise Telegram redelivers the same update
        return Response.json({});
    }),
};

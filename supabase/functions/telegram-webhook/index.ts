// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {withSupabase} from "jsr:@supabase/server@^1";
import {config} from "../../src/config.ts";
import type {TelegramUpdate} from "../../src/adapters/telegram-api-client.ts";
import {messageRouter} from "../../src/presentation/message-router.ts";

// Telegram redelivers an update when a previous attempt looks failed to it (time-out,
// cold start), so the same update_id may arrive twice: remembering recent ids keeps a
// retried delivery from producing a second reply.
const processedUpdateIds = new Map<number, number>();
const PROCESSED_UPDATE_TTL_MS = 10 * 60 * 1000;

const isRedeliveredUpdate = (updateId: number): boolean => {
    const now = Date.now();

    for (const [id, processedAt] of processedUpdateIds) {
        if (now - processedAt > PROCESSED_UPDATE_TTL_MS) {
            processedUpdateIds.delete(id);
        }
    }

    if (processedUpdateIds.has(updateId)) {
        return true;
    }

    processedUpdateIds.set(updateId, now);
    return false;
};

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

        const update = await req.json().catch(() => null) as TelegramUpdate | null;

        // A redelivered update is acknowledged again, but handled only once
        if (typeof update?.update_id === "number" && isRedeliveredUpdate(update.update_id)) {
            return Response.json({});
        }

        // Edited messages, channel posts etc. are ignored by messageRouter without a reply
        try {
            if (update) {
                await messageRouter.execute(update);
            }
        } catch (error) {
            console.error("Failed to handle update:", error);
        }

        // Always 200, otherwise Telegram redelivers the same update
        return Response.json({});
    }),
};

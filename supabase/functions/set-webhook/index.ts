// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {withSupabase} from "jsr:@supabase/server@^1";
import {config} from "../../src/config.ts";
import {telegramApiClient} from "../../src/adapters/telegram-api-client.ts";
import {telegramCommandMenu} from "../../src/presentation/telegram-command-menu.ts";

// Registers the telegram-webhook function as the bot's webhook and its "/" menu; idempotent, safe to call any number of times
export default {
    fetch: withSupabase({
        auth: "none",
    }, async () => {
        const webhookUrl = `${config.publicUrl}/functions/v1/telegram-webhook`;
        const result = await telegramApiClient.setWebhook(webhookUrl);
        console.log("setWebhook:", webhookUrl, result);

        const menu = await telegramApiClient.setMyCommands(telegramCommandMenu);
        console.log("setMyCommands:", menu);

        return Response.json({webhookUrl, result, menu});
    }),
};

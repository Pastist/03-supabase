// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {withSupabase} from "jsr:@supabase/server@^1";

// Liveness probe: no JWT, no API key, no secrets and no external calls
export default {
    fetch: withSupabase({
        auth: "none",
    }, async () => Response.json({ok: true})),
};

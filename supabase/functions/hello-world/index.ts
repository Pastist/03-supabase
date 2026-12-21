// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {withSupabase} from "jsr:@supabase/server@^1";
 
// Public hello world: no JWT, no API key, no authorization of any kind
export default {
    fetch: withSupabase({
        auth: "none",
    }, async () => new Response("Hello, world!!!!")),
};
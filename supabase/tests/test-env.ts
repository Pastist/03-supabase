// config.ts checks the required variables on import, so the tests always run with dummy values:
// the same values in every environment and no risk of using a real bot token.
// Every test imports this module first, so the values are set before config.ts is evaluated.
process.env.TELEGRAM_TOKEN = "000000000:test-token";
process.env.WEBHOOK_SECRET = "test-webhook-secret";
process.env.WEATHER_API_KEY = "test-weather-key";
process.env.PUBLIC_URL = "https://example.supabase.co";
// Optional in config.ts: an empty value keeps /joke tests offline (no DeepSeek translation calls).
process.env.DEEPSEEK_API_KEY = "";

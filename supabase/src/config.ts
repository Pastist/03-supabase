interface Config {
    telegramToken: string;
    webhookSecret: string;
    weatherApiKey: string;
    deepseekApiKey?: string;
    publicUrl: string;
}

// Values come from environment variables (locally from .env, see .env.example).
const rawConfig: Record<keyof Config, string | undefined> = {
    telegramToken: process.env.TELEGRAM_TOKEN,
    webhookSecret: process.env.WEBHOOK_SECRET,
    // Free key after registration: https://www.weatherapi.com/my/
    weatherApiKey: process.env.WEATHER_API_KEY,
    // Optional: without it jokes are sent without a translation.
    deepseekApiKey: process.env.DEEPSEEK_API_KEY,
    publicUrl: process.env.PUBLIC_URL,
};

const requiredKeys: (keyof Config)[] = ["telegramToken", "webhookSecret", "weatherApiKey", "publicUrl"];
const missing = requiredKeys.filter((key) => !rawConfig[key]?.trim());
if (missing.length > 0) {
    throw new Error(`Missing config values (check environment variables, see .env.example): ${missing.join(", ")}`);
}

export const config = rawConfig as Config;

import { config } from "../config.ts";

const DEEPSEEK_URL = "https://api.deepseek.com/chat/completions";
const MODEL = "deepseek-flash";
const REQUEST_TIMEOUT_MS = 8000;

// The prompt is fixed by the spec (03-joke.md, §6): preserve meaning and humour while
// adapting wordplay, and retain symbol-only parts unchanged.
const SYSTEM_PROMPT = [
  "Ты профессиональный переводчик, специализируешься на юморе.",
  "Задача. Перевести английскую шутку на русский язык.",
  "Требование. Сохранить юмористический эффект. Переводить точно и сохранять все понятия и реалии: если в шутке обыгрывается известное слово, это понятие должно остаться в переводе. Если игра слов не переводится, передай её похожим русским каламбуром и коротко поясни исходную игру слов в скобках. Если часть шутки состоит только из символов, верни её без изменений.",
].join("\n");

// JokeAPI jokes are English, so a search word is translated to English first (FR-2.6).
const WORD_PROMPT = [
  "Ты переводчик.",
  "Переведи слово или короткую фразу на английский язык.",
  "Выводи только перевод без объяснений, кавычек и знаков препинания в конце.",
].join("\n");

interface DeepSeekResponse {
  choices?: { message?: { content?: string } }[];
}

export const deepseekApiClient = {
  baseUrl: DEEPSEEK_URL,

  // Translation is optional: without DEEPSEEK_API_KEY jokes are sent without a translation.
  get enabled(): boolean {
    return Boolean(config.deepseekApiKey?.trim());
  },

  // Returns the Russian translation of the text; throws when the call fails.
  async translate(text: string, systemPrompt: string = SYSTEM_PROMPT): Promise<string> {
    if (!this.enabled) {
      throw new Error("DEEPSEEK_API_KEY is not configured");
    }

    const response = await fetch(this.baseUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.deepseekApiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: text },
        ],
        // DeepSeek enables thinking mode by default; a translation does not need it.
        thinking: { type: "disabled" },
        stream: false,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const data = (await response.json().catch(() => null)) as DeepSeekResponse | null;

    if (!response.ok) {
      throw new Error(`DeepSeek translate failed: HTTP ${response.status}`);
    }

    const translated = data?.choices?.[0]?.message?.content?.trim();

    if (!translated) {
      throw new Error("DeepSeek returned an empty translation");
    }

    return translated;
  },

  // Translates a search word to English for JokeAPI's contains filter; throws when the call fails.
  async translateWord(word: string): Promise<string> {
    return this.translate(word, WORD_PROMPT);
  },
};

import { jokeApiClient, type Joke } from "../adapters/joke-api-client.ts";
import { deepseekApiClient } from "../adapters/deepseek-api-client.ts";
import { telegramApiClient } from "../adapters/telegram-api-client.ts";
import { getJokePresenter } from "../presentation/get-joke-presenter.ts";

type CodedError = Error & { code?: string };

type TranslatedJoke =
  | { type: "single"; text: string; translation?: string }
  | { type: "twopart"; setup: string; delivery: string; translation?: { setup: string; delivery: string } };

interface GetJokeParams {
  chatId: number;
  category?: string;
  extraWords?: number;
}

// JokeAPI repeats jokes, so translations are cached to save calls to DeepSeek.
const translationCache = new Map<string, string>();
const TRANSLATION_CACHE_LIMIT = 200;

const cachedTranslation = async (
  text: string,
  translate: (value: string) => Promise<string> = (value) => deepseekApiClient.translate(value),
): Promise<string> => {
  const cached = translationCache.get(text);

  if (cached !== undefined) {
    return cached;
  }

  const translated = await translate(text);

  if (translationCache.size >= TRANSLATION_CACHE_LIMIT) {
    const oldest = translationCache.keys().next().value;
    if (oldest !== undefined) {
      translationCache.delete(oldest);
    }
  }

  translationCache.set(text, translated);
  return translated;
};

// FR-2.6: JokeAPI jokes are English, so a non-Latin search word is translated to English.
// A failed or skipped translation is not an error: the original word is searched as is (NFR-2).
const searchWordFor = async (word: string): Promise<string> => {
  if (!deepseekApiClient.enabled || /^[a-z]+$/i.test(word)) {
    return word;
  }

  try {
    return await cachedTranslation(`word: ${word}`, (value) => deepseekApiClient.translateWord(value));
  } catch (error) {
    console.error("getJokeUseCase: word translation failed:", (error as Error).message);
    return word;
  }
};

// Adds the Russian translation to the joke; a failed translation leaves the joke in English (FR-2.4).
const withTranslation = async (joke: Joke): Promise<TranslatedJoke> => {
  if (!deepseekApiClient.enabled) {
    return joke;
  }

  try {
    if (joke.type === "single") {
      return { ...joke, translation: await cachedTranslation(joke.text) };
    }

    const [setup, delivery] = await Promise.all([
      cachedTranslation(joke.setup),
      cachedTranslation(joke.delivery),
    ]);

    return { ...joke, translation: { setup, delivery } };
  } catch (error) {
    console.error("getJokeUseCase: translation failed:", (error as Error).message);
    return joke;
  }
};

// NFR-1: a reply Telegram did not accept is retried once as the service-unavailable text.
const send = async (chatId: number, text: string): Promise<void> => {
  if (!(await telegramApiClient.sendMessage(chatId, text))) {
    await telegramApiClient.sendMessage(chatId, getJokePresenter.unavailable());
  }
};

export const getJokeUseCase = {
  // FR-2.5: extraWords counts the words after the first one; any extra word is a wrong format.
  async execute({ chatId, category, extraWords = 0 }: GetJokeParams): Promise<void> {
    if (extraWords > 0) {
      await send(chatId, getJokePresenter.invalidRequest());
      return;
    }

    const topic = String(category ?? "").trim();
    const isCategory = jokeApiClient.isCategory(topic);
    // FR-2.6: a word that is not a service category is searched in the joke text.
    const searchWord = topic && !isCategory ? await searchWordFor(topic) : undefined;

    let text: string;

    try {
      const joke = await jokeApiClient.getJoke(isCategory ? topic : undefined, searchWord);
      text = getJokePresenter.joke(await withTranslation(joke));
    } catch (error) {
      if ((error as CodedError).code === "CATEGORY_NOT_FOUND") {
        text = searchWord
          ? getJokePresenter.noJokesByWord(topic)
          : getJokePresenter.noJokes(topic);
      } else {
        console.error("getJokeUseCase: joke request failed:", (error as Error).message);
        text = getJokePresenter.jokesUnavailable();
      }
    }

    await send(chatId, text);
  },
};

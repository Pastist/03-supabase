export type JokePresentation =
  | {
    type: "single";
    text: string;
    setup?: undefined;
    delivery?: undefined;
    translation?: string;
  }
  | {
    type: "twopart";
    setup: string;
    delivery: string;
    text?: undefined;
    translation?: { setup: string; delivery: string };
  };

export const getJokePresenter = {
  formatHint:
    "Формат: /joke, /joke <категория> или /joke <слово>\nНапример: /joke programming или /joke кот",

  // The original English joke goes first, the Russian translation (when available) below it.
  joke({ type, text, setup, delivery, translation }: JokePresentation): string {
    if (type === "twopart") {
      const original = `😄 ${setup}\n\n${delivery}`;

      return translation
        ? `${original}\n\n🇷🇺 ${translation.setup}\n\n${translation.delivery}`
        : original;
    }

    return translation ? `😄 ${text}\n\n🇷🇺 ${translation}` : `😄 ${text}`;
  },

  noJokes(category: string): string {
    return `❌ Не нашёл шуток в категории «${category}».\n${this.formatHint}`;
  },

  // FR-2.6: the word is a search filter, so the joke text simply has no such word.
  noJokesByWord(word: string): string {
    return `❌ Не нашёл шуток про «${word}».\n${this.formatHint}`;
  },

  invalidRequest(): string {
    return `🤔 Не понял запрос.\n${this.formatHint}`;
  },

  jokesUnavailable(): string {
    return "⚠️ Сервис шуток сейчас недоступен, попробуй позже.";
  },

  // Telegram did not accept the reply (FR-2, 03-joke.md): the same text as the other scenarios
  unavailable(): string {
    return "⚠️ Сервис сейчас недоступен, попробуй позже.";
  },
};

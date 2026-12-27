export interface TelegramCommandMenuItem {
  command: string;
  description: string;
}

// Commands for the Telegram menu button and "/" autocomplete (webhook).
export const telegramCommandMenu: TelegramCommandMenuItem[] = [
  { command: "convert", description: "Конвертация валют" },
  { command: "weather", description: "Погода сейчас в городе" },
  { command: "joke", description: "Шутка из JokeAPI" },
  { command: "dog", description: "Фото собаки" },
];

export const startGreetingPresenter = {
  greeting(firstName?: string): string {
    const hello = firstName ? `👋 Привет, ${firstName}!` : "👋 Привет!";

    return [
      `${hello} Я умею конвертировать валюты, показывать погоду, шутить и присылать фото собак.`,
      "Попробуй, например:",
      "/convert 100 USD EUR",
      "/weather Минск",
      "/joke programming",
      "/dog",
    ].join("\n");
  },

  // Telegram did not accept the message (FR-2, 01-currency-exchange.md)
  unavailable(): string {
    return "⚠️ Сервис сейчас недоступен, попробуй позже.";
  },
};

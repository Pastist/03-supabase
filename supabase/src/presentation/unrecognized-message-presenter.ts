export const unrecognizedMessagePresenter = {
  // Only commands that do something useful; /start is deliberately not listed
  hint(): string {
    return [
      "Рад буду помочь, выбери команду:",
      "/convert <сумма> <из валюты> <в валюту> — конвертация, например /convert 100 USD EUR",
      "/weather <город> — погода сейчас, например /weather Минск",
      "/joke [категория] — шутка, например /joke programming",
      "/dog [порода] — фото собаки, например /dog корги",
    ].join("\n");
  },

  // Telegram did not accept the message (FR-4, 01-currency-exchange.md)
  unavailable(): string {
    return "⚠️ Сервис сейчас недоступен, попробуй позже.";
  },
};

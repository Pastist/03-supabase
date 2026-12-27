import { telegramApiClient } from "../adapters/telegram-api-client.ts";
import { unrecognizedMessagePresenter } from "../presentation/unrecognized-message-presenter.ts";

export const unrecognizedMessageUseCase = {
  async execute({ chatId }: { chatId: number }): Promise<void> {
    const sent = await telegramApiClient.sendMessage(chatId, unrecognizedMessagePresenter.hint());

    // NFR-1: Telegram did not accept the message — try the service-unavailable reply
    if (!sent) {
      await telegramApiClient.sendMessage(chatId, unrecognizedMessagePresenter.unavailable());
    }
  },
};

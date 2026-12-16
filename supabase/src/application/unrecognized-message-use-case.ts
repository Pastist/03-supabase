import { telegramApiClient } from "../adapters/telegram-api-client.ts";
import { unrecognizedMessagePresenter } from "../presentation/unrecognized-message-presenter.ts";

export const unrecognizedMessageUseCase = {
  async execute({ chatId }: { chatId: number }): Promise<void> {
    await telegramApiClient.sendMessage(chatId, unrecognizedMessagePresenter.hint());
  },
};

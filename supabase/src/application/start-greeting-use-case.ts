import { telegramApiClient } from "../adapters/telegram-api-client.ts";
import { startGreetingPresenter } from "../presentation/telegram-command-menu.ts";

interface StartGreetingParams {
  chatId: number;
  firstName?: string;
}

export const startGreetingUseCase = {
  async execute({ chatId, firstName }: StartGreetingParams): Promise<void> {
    const sent = await telegramApiClient.sendMessage(chatId, startGreetingPresenter.greeting(firstName));

    // NFR-1: Telegram did not accept the message — try the service-unavailable reply
    if (!sent) {
      await telegramApiClient.sendMessage(chatId, startGreetingPresenter.unavailable());
    }
  },
};

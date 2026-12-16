import { telegramApiClient } from "../adapters/telegram-api-client.ts";
import { startGreetingPresenter } from "../presentation/telegram-command-menu.ts";

interface StartGreetingParams {
  chatId: number;
  firstName?: string;
}

export const startGreetingUseCase = {
  async execute({ chatId, firstName }: StartGreetingParams): Promise<void> {
    await telegramApiClient.sendMessage(chatId, startGreetingPresenter.greeting(firstName));
  },
};

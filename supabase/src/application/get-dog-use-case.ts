import { dogApiClient } from "../adapters/dog-api-client.ts";
import { telegramApiClient } from "../adapters/telegram-api-client.ts";
import { getDogPresenter } from "../presentation/get-dog-presenter.ts";

type CodedError = Error & { code?: string };

interface GetDogParams {
  chatId: number;
  breed?: string;
}

export const getDogUseCase = {
  async execute({ chatId, breed }: GetDogParams): Promise<void> {
    // The breed dictionary lives in the presenter: it turns a word into the Dog CEO path (FR-2.4).
    const breedPath = getDogPresenter.breedPath(breed);
    let photo: { imageUrl: string; breed: string } | undefined;
    let caption: string | undefined;

    try {
      photo = await dogApiClient.getRandomDogPhoto(breedPath);
      // FR-2.2: the caption names the requested breed; Dog CEO may answer with a sub-breed image
      caption = getDogPresenter.dogPhoto(breedPath ?? photo.breed);
    } catch (error) {
      if ((error as CodedError).code !== "BREED_NOT_FOUND") {
        console.error("getDogUseCase: photo request failed:", (error as Error).message);
        await telegramApiClient.sendMessage(chatId, getDogPresenter.dogUnavailable());
        return;
      }

      // An unknown breed is not an error: the user gets a random photo (FR-2.5).
      try {
        photo = await dogApiClient.getRandomDogPhoto();
        caption = getDogPresenter.dogPhoto(photo.breed);
      } catch (retryError) {
        console.error("getDogUseCase: photo request failed:", (retryError as Error).message);
        await telegramApiClient.sendMessage(chatId, getDogPresenter.dogUnavailable());
        return;
      }
    }

    try {
      // The image is downloaded here and sent as a file, so Telegram does not fetch the URL (NFR-3).
      const image = await dogApiClient.downloadPhoto(photo!.imageUrl);
      await telegramApiClient.sendPhoto(chatId, image, caption!);
    } catch (error) {
      console.error("getDogUseCase: sendPhoto failed:", (error as Error).message);
      await telegramApiClient.sendMessage(chatId, getDogPresenter.sendPhotoFailed());
    }
  },
};

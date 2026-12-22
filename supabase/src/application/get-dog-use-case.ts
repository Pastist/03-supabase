import { dogBreeds } from "./dog-breeds.ts";
import { dogApiClient, type DogPhoto } from "../adapters/dog-api-client.ts";
import { telegramApiClient } from "../adapters/telegram-api-client.ts";
import { getDogPresenter } from "../presentation/get-dog-presenter.ts";

type CodedError = Error & { code?: string };

interface GetDogParams {
  chatId: number;
  breed?: string;
}

export const getDogUseCase = {
  async execute({ chatId, breed }: GetDogParams): Promise<void> {
    // FR-2.4: the breed dictionary belongs to the use case and turns a word into the Dog CEO path.
    const breedPath = dogBreeds.pathFor(breed);
    let photo: DogPhoto | undefined;
    let caption: string | undefined;

    try {
      photo = await dogApiClient.getRandomDogPhoto(breedPath);
      caption = getDogPresenter.dogPhoto(dogBreeds.nameFor(photo.breed));
    } catch (error) {
      if ((error as CodedError).code !== "BREED_NOT_FOUND") {
        console.error("getDogUseCase: photo request failed:", (error as Error).message);
        await telegramApiClient.sendMessage(chatId, getDogPresenter.dogUnavailable());
        return;
      }

      // An unknown breed is not an error: the user gets a random photo (FR-2.5).
      try {
        photo = await dogApiClient.getRandomDogPhoto();
        caption = getDogPresenter.dogPhoto(dogBreeds.nameFor(photo.breed));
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

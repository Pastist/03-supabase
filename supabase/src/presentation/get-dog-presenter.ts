// The emoji is written as an escape so the source stays ASCII-safe.
const DOG_EMOJI = "\u{1F415}";

export const getDogPresenter = {
  // FR-2.2: the caption names the breed already resolved by the use case.
  dogPhoto(breedName: string): string {
    return `${DOG_EMOJI} ${breedName}`;
  },

  dogUnavailable(): string {
    return "⚠️ Сервис с фото собак сейчас недоступен, попробуй позже.";
  },

  sendPhotoFailed(): string {
    return "⚠️ Не получилось отправить фото, попробуй ещё раз.";
  },
};

import { dogBreeds } from "./dog-breeds.ts";

const normalizeBreedName = (text: unknown): string =>
  String(text ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[-–—]/g, " ")
    .replace(/[.,!?]/g, "")
    .replace(/\s+/g, " ")
    .trim();

// Built once per process from the breed dictionary (FR-2.2, FR-2.4).
const breedPaths = new Map<string, string>(
  dogBreeds.flatMap(([path, , aliases]) => aliases.map((alias): [string, string] => [alias, path])),
);
const breedNames = new Map<string, string>(
  dogBreeds.map(([path, name]): [string, string] => [path, name]),
);

// The image URL carries the breed with dashes: https://images.dog.ceo/breeds/terrier-yorkshire/<file>.jpg
const pathFromImageCode = (code: string): string => code.replace("-", "/");

// The emoji is written as an escape so the source stays ASCII-safe.
const DOG_EMOJI = "\u{1F415}";

export const getDogPresenter = {
  // FR-2.4: a Russian breed name/synonym or a Latin code (optionally with a sub-breed) → service path.
  breedPath(text?: string): string | undefined {
    const normalized = normalizeBreedName(text);

    if (!normalized) {
      return undefined;
    }

    const known = breedPaths.get(normalized);

    if (known) {
      return known;
    }

    return /^[a-z]+(\/[a-z]+)?$/.test(normalized) ? normalized : undefined;
  },

  // FR-2.2: Russian name from the dictionary; an unknown breed keeps the service code.
  breedName(breed?: string): string {
    const code = String(breed ?? "");

    if (!code) {
      return "Собака";
    }

    const full = breedNames.get(pathFromImageCode(code));

    if (full) {
      return full;
    }

    const first = code.split("-")[0];
    return breedNames.get(first) ?? first;
  },

  dogPhoto(breed?: string): string {
    return `${DOG_EMOJI} ${this.breedName(breed)}`;
  },

  dogUnavailable(): string {
    return "⚠️ Сервис с фото собак сейчас недоступен, попробуй позже.";
  },

  sendPhotoFailed(): string {
    return "⚠️ Не получилось отправить фото, попробуй ещё раз.";
  },
};

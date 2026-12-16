const DOG_API_URL = "https://dog.ceo/api";
// Dog CEO occasionally answers slower than five seconds, and a photo is downloaded here as well.
const REQUEST_TIMEOUT_MS = 15000;

// The image URL carries the breed: https://images.dog.ceo/breeds/<breed>/<file>.jpg
const breedFromUrl = (url: string): string => String(url).match(/\/breeds\/([^/]+)\//)?.[1] ?? "";

// One retry hides a transient network or timeout failure; HTTP errors are answered, not thrown.
const requestWithRetry = async (url: string): Promise<Response> => {
  const attempt = () => fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

  try {
    return await attempt();
  } catch {
    return attempt();
  }
};

type CodedError = Error & { code?: string };

interface DogApiResponse {
  status?: string;
  message?: string;
}

export interface DogPhoto {
  imageUrl: string;
  breed: string;
}

export interface DownloadedPhoto {
  bytes: Uint8Array;
  contentType: string;
}

export const dogApiClient = {
  baseUrl: DOG_API_URL,

  // Returns { imageUrl, breed }; throws code "BREED_NOT_FOUND" for an unknown breed.
  // breedPath is the Dog CEO path from getDogPresenter.breedPath: "corgi" or "terrier/yorkshire".
  async getRandomDogPhoto(breedPath?: string): Promise<DogPhoto> {
    const path = breedPath
      ? `/breed/${breedPath.split("/").map(encodeURIComponent).join("/")}/images/random`
      : "/breeds/image/random";
    const response = await requestWithRetry(`${this.baseUrl}${path}`);
    const data = (await response.json().catch(() => null)) as DogApiResponse | null;

    if (response.status === 404 || data?.status === "error") {
      const error = new Error(`Dog CEO does not know the breed: ${data?.message ?? "404"}`) as CodedError;
      error.code = "BREED_NOT_FOUND";
      throw error;
    }

    const message = data?.message;

    if (!response.ok || data?.status !== "success" || typeof message !== "string") {
      throw new Error(`Dog CEO responded with HTTP ${response.status}`);
    }

    return { imageUrl: message, breed: breedFromUrl(message) };
  },

  // Downloads the image here so Telegram receives a ready file instead of fetching the URL (NFR-3).
  async downloadPhoto(imageUrl: string): Promise<DownloadedPhoto> {
    const response = await requestWithRetry(imageUrl);

    if (!response.ok) {
      throw new Error(`Photo download failed with HTTP ${response.status}`);
    }

    return {
      // Uint8Array instead of Node's Buffer: the hosted Supabase Edge Runtime has no Buffer global.
      bytes: new Uint8Array(await response.arrayBuffer()),
      contentType: response.headers.get("content-type") || "image/jpeg",
    };
  },
};

const JOKE_API_URL = "https://v2.jokeapi.dev/joke/";
const REQUEST_TIMEOUT_MS = 5000;
const ANY_CATEGORY = "Any";

// Categories the service filters by; any other word is a search word (FR-2.6).
const CATEGORIES = new Set(["programming", "misc", "dark", "pun", "spooky", "christmas", "any"]);

type CodedError = Error & { code?: string };

interface JokeApiResponse {
  error?: boolean;
  code?: number | string;
  message?: string;
  type?: string;
  joke?: string;
  setup?: string;
  delivery?: string;
}

export type Joke =
  | { type: "single"; text: string }
  | { type: "twopart"; setup: string; delivery: string };

export const jokeApiClient = {
  baseUrl: JOKE_API_URL,

  // Tells one of the service categories from a free search word.
  isCategory(text: unknown): boolean {
    return CATEGORIES.has(String(text ?? "").trim().toLowerCase());
  },

  // Returns { type: "single", text } or { type: "twopart", setup, delivery }.
  // searchWord keeps only jokes whose text contains that substring (contains filter).
  async getJoke(category?: string, searchWord?: string): Promise<Joke> {
    const path = category ? encodeURIComponent(category) : ANY_CATEGORY;
    const filter = searchWord ? `safe-mode&contains=${encodeURIComponent(searchWord)}` : "safe-mode";
    const response = await fetch(`${this.baseUrl}${path}?${filter}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const data = (await response.json().catch(() => null)) as JokeApiResponse | null;

    // Code 106 means nothing was found (unknown category, no safe jokes, no such word);
    // any other error code or an error without a code is a service failure (FR-2, §6).
    if (data?.error) {
      const error = new Error(
        `JokeAPI returned an error: ${data.message ?? "unknown"} (code ${data.code ?? "none"})`,
      ) as CodedError;

      if (Number(data.code) === 106) {
        error.code = "CATEGORY_NOT_FOUND";
      }

      throw error;
    }

    if (!response.ok) {
      throw new Error(`JokeAPI responded with HTTP ${response.status}`);
    }

    if (data?.type === "single" && typeof data.joke === "string") {
      return { type: "single", text: data.joke };
    }

    if (data?.type === "twopart" && data.setup && data.delivery) {
      return { type: "twopart", setup: data.setup, delivery: data.delivery };
    }

    throw new Error("JokeAPI returned an unexpected response");
  },
};

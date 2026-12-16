import { config } from "../config.ts";

const CURRENT_URL = "https://api.weatherapi.com/v1/current.json";
const REQUEST_TIMEOUT_MS = 5000;

type CodedError = Error & { code?: string };

interface WeatherApiError {
  code?: number | string;
  message?: string;
}

interface WeatherApiResponse {
  location?: { name?: string; country?: string; localtime?: string };
  current?: {
    temp_c?: number;
    feelslike_c?: number;
    wind_kph?: number;
    humidity?: number;
    condition?: { text?: string };
  };
  error?: WeatherApiError;
}

export interface CurrentWeather {
  city: string;
  country: string;
  localTime: string;
  description: string;
  temperatureC: number;
  feelsLikeC: number;
  windKph: number;
  humidity: number;
}

export const weatherApiClient = {
  baseUrl: CURRENT_URL,

  // Returns plain weather data; throws an error with code "CITY_NOT_FOUND" for an unknown city.
  async getCurrentWeather(city: string): Promise<CurrentWeather> {
    if (!config.weatherApiKey) {
      throw new Error("WEATHER_API_KEY is not configured");
    }

    const url = new URL(this.baseUrl);
    url.search = String(
      new URLSearchParams({
        key: config.weatherApiKey,
        q: city,
        aqi: "no",
        lang: "ru",
      }),
    );

    const response = await fetch(url, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    // The provider rate limit is a separate case: the city itself may be valid.
    if (response.status === 429) {
      const error = new Error("WeatherAPI rate limit exceeded") as CodedError;
      error.code = "WEATHER_QUOTA";
      throw error;
    }

    const data = (await response.json().catch(() => null)) as WeatherApiResponse | null;
    const apiError = data?.error;

    if (Number(apiError?.code) === 1006) {
      const error = new Error(`No matching location found: ${city}`) as CodedError;
      error.code = "CITY_NOT_FOUND";
      throw error;
    }

    if (apiError) {
      throw new Error(
        `WeatherAPI error ${apiError.code ?? "unknown"}: ${apiError.message ?? "unknown error"}`,
      );
    }

    if (!response.ok) {
      throw new Error(`WeatherAPI responded with HTTP ${response.status}`);
    }

    const location = data?.location;
    const current = data?.current;
    const description = current?.condition?.text;
    const numericFields = [
      current?.temp_c,
      current?.feelslike_c,
      current?.wind_kph,
      current?.humidity,
    ];

    if (
      !location?.name ||
      !location?.country ||
      !location?.localtime ||
      !description ||
      !numericFields.every(Number.isFinite)
    ) {
      throw new Error("WeatherAPI returned an incomplete current weather response");
    }

    return {
      city: location.name,
      country: location.country,
      localTime: location.localtime,
      description,
      temperatureC: current!.temp_c!,
      feelsLikeC: current!.feelslike_c!,
      windKph: current!.wind_kph!,
      humidity: current!.humidity!,
    };
  },
};

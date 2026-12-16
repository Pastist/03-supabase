import { weatherApiClient } from "../adapters/weather-api-client.ts";
import { telegramApiClient } from "../adapters/telegram-api-client.ts";
import { getWeatherPresenter } from "../presentation/get-weather-presenter.ts";

type CodedError = Error & { code?: string };

interface GetWeatherParams {
  chatId: number;
  city?: string;
}


export const getWeatherUseCase = {
  async execute({ chatId, city }: GetWeatherParams): Promise<void> {
    if (!city) {
      await telegramApiClient.sendMessage(chatId, getWeatherPresenter.cityMissing());
      return;
    }

    let text: string;
    try {
      const weather = await weatherApiClient.getCurrentWeather(city);
      text = getWeatherPresenter.weather(weather);
    } catch (error) {
      const err = error as CodedError;
      if (err.code === "CITY_NOT_FOUND") {
        text = getWeatherPresenter.cityNotFound(city);
      } else if (err.code === "WEATHER_QUOTA") {
        text = getWeatherPresenter.quotaExceeded();
      } else {
        console.error("getWeatherUseCase: weather request failed:", err.message);
        text = getWeatherPresenter.weatherUnavailable();
      }
    }

    await telegramApiClient.sendMessage(chatId, text);
  },
};

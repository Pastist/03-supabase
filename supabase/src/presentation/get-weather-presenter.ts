interface WeatherView {
  city: string;
  country: string;
  localTime: string;
  description: string;
  temperatureC: number;
  feelsLikeC: number;
  windKph: number;
  humidity: number;
}

export const getWeatherPresenter = {
  formatHint: "Формат: /weather <город>\nНапример: /weather Минск",

  weather(weather: WeatherView): string {
    return [
      `🌤 ${weather.city}, ${weather.country} (${weather.localTime})`,
      `${weather.description}, ${weather.temperatureC}°C (ощущается как ${weather.feelsLikeC}°C)`,
      `Ветер ${weather.windKph} км/ч, влажность ${weather.humidity}%`,
    ].join("\n");
  },

  cityMissing(): string {
    return `🤔 Не указан город.\n${this.formatHint}`;
  },

  cityNotFound(city: string): string {
    return `❌ Не нашёл город «${city}».\n${this.formatHint}`;
  },

  quotaExceeded(): string {
    return "⚠️ Сервис погоды ограничил частоту запросов, попробуй через минуту.";
  },

  weatherUnavailable(): string {
    return "⚠️ Сервис погоды сейчас недоступен, попробуй позже.";
  },
};

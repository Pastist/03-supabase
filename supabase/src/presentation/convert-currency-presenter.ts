interface ConvertedParams {
  amount: number;
  from: string;
  to: string;
  result: number;
  rate: number;
  date: string;
}

interface UnknownCurrencyParams {
  currency?: string;
  from: string;
  to: string;
}

export const convertCurrencyPresenter = {
  formatHint:
    "Формат: /convert <сумма> <из валюты> <в валюту>\nНапример: /convert 100 USD EUR или /convert 100 долларов в евро",

  converted({ amount, from, to, result, rate, date }: ConvertedParams): string {
    return [
      `💱 ${this.formatNumber(amount)} ${from} = ${this.formatNumber(result)} ${to}`,
      `Курс на ${date}: 1 ${from} = ${this.formatNumber(rate, 5)} ${to}`,
    ].join("\n");
  },

  invalidRequest(): string {
    return `🤔 Не понял запрос.\n${this.formatHint}`;
  },

  // currency is the code the service rejected; may be missing, then both requested codes are named
  unknownCurrency({ currency, from, to }: UnknownCurrencyParams): string {
    return `❌ Не знаю такую валюту (${currency ?? `${from} или ${to}`}).\n${this.formatHint}`;
  },

  ratesUnavailable(): string {
    return "⚠️ Сервис курсов сейчас недоступен, попробуй позже.";
  },

  // One rule for all numbers: "." as the decimal separator, "," for thousands.
  // Result and amount are up to 4 decimals; the rate is up to 5.
  formatNumber(value: number, maximumFractionDigits = 4): string {
    return value.toLocaleString("en-US", { maximumFractionDigits });
  },
};

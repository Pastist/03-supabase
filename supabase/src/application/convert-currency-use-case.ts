import {telegramApiClient} from "../adapters/telegram-api-client.ts";
import {cbrApiClient} from "../adapters/cbr-api-client.ts";
import {convertCurrencyPresenter} from "../presentation/convert-currency-presenter.ts";

type CodedError = Error & {code?: string; currency?: string};

interface ConvertCurrencyParams {
    chatId: number;
    amount?: number;
    from?: string;
    to?: string;
}

export const convertCurrencyUseCase = {
    // amount is a number, from/to are the currencies as the user typed them; whatever was not parsed stays undefined
    async execute({chatId, amount, from, to}: ConvertCurrencyParams): Promise<void> {
        const fromCode = from ? cbrApiClient.resolveCurrency(from) : undefined;
        const toCode = to ? cbrApiClient.resolveCurrency(to) : undefined;
        const value = Number.isFinite(amount) && (amount as number) > 0 ? (amount as number) : undefined;

        if (value === undefined || !fromCode || !toCode) {
            await telegramApiClient.sendMessage(chatId, convertCurrencyPresenter.invalidRequest());
            return;
        }

        let text: string;
        try {
            const {date, rate} = await cbrApiClient.getRate(fromCode, toCode);
            text = convertCurrencyPresenter.converted({
                amount: value,
                from: fromCode,
                to: toCode,
                result: value * rate,
                rate,
                date,
            });
        } catch (error) {
            const err = error as CodedError;
            if (err.code === "UNKNOWN_CURRENCY") {
                text = convertCurrencyPresenter.unknownCurrency({
                    currency: err.currency,
                    from: fromCode,
                    to: toCode,
                });
            } else {
                console.error("convertCurrencyUseCase: rate request failed:", err.message);
                text = convertCurrencyPresenter.ratesUnavailable();
            }
        }

        await telegramApiClient.sendMessage(chatId, text);
    },
};

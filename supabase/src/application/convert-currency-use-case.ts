import {telegramApiClient} from "../adapters/telegram-api-client.ts";
import {cbrApiClient} from "../adapters/cbr-api-client.ts";
import {convertCurrencyPresenter} from "../presentation/convert-currency-presenter.ts";

type CodedError = Error & {code?: string; currency?: string};

interface ConvertCurrencyParams {
    chatId: number;
    amount?: number;
    words?: string[];
}

const SEPARATOR_WORD = /^(в|во)$/i;

// FR-3.4: the words after the amount are split into two currencies — by "в" when present,
// otherwise by the first split where both sides are recognised.
const resolvePair = (words: string[]): {from: string; to: string} | undefined => {
    const separator = words.findIndex(
        (word, index) => index > 0 && index < words.length - 1 && SEPARATOR_WORD.test(word),
    );
    const pairs: [string[], string[]][] = separator > 0
        ? [[words.slice(0, separator), words.slice(separator + 1)]]
        : words.slice(1).map((_, index): [string[], string[]] => [words.slice(0, index + 1), words.slice(index + 1)]);

    for (const [fromWords, toWords] of pairs) {
        const from = cbrApiClient.resolveCurrency(fromWords.join(" "));
        const to = cbrApiClient.resolveCurrency(toWords.join(" "));

        if (from && to) {
            return {from, to};
        }
    }

    return undefined;
};

export const convertCurrencyUseCase = {
    // amount is a number, words are the words after the amount; whatever was not parsed stays undefined
    async execute({chatId, amount, words = []}: ConvertCurrencyParams): Promise<void> {
        const value = amount !== undefined && Number.isFinite(amount) && amount > 0 ? amount : undefined;
        const pair = value === undefined ? undefined : resolvePair(words);

        if (value === undefined || !pair) {
            await telegramApiClient.sendMessage(chatId, convertCurrencyPresenter.invalidRequest());
            return;
        }

        const {from: fromCode, to: toCode} = pair;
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

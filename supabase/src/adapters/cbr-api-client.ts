const USER_AGENT = "Mozilla/5.0 (compatible; telegram-bot-02-01/1.0)";
const REQUEST_TIMEOUT_MS = 5000;

// FR-3.4: Russian currency names → ISO codes. Keys are word stems, so any case form
// (долларов ← доллар) and an abbreviation of three or more letters (долл) match; a two-word
// key is a compound name (бел руб → BYN).
const CURRENCY_NAMES: [string[], string][] = `руб:RUB, росс руб:RUB, доллар:USD, доллар сша:USD, американ доллар:USD,
евро:EUR, фунт:GBP, фунт стерлинг:GBP, иен:JPY, йен:JPY, японск иен:JPY, юан:CNY,
китайск юан:CNY, франк:CHF, швейцарск франк:CHF, лир:TRY, турецк лир:TRY, грив:UAH,
украин грив:UAH, тенге:KZT, казахстан тенге:KZT, белруб:BYN, бел руб:BYN, злот:PLN,
вон:KRW, бат:THB, дирхам:AED, руп:INR, сом:KGS, сомони:TJS, драм:AMD, манат:AZN,
азербайджан манат:AZN, лари:GEL, реал:BRL, форинт:HUF, донг:VND, рэнд:ZAR, тугрик:MNT,
кьят:MMK, быр:ETB, найр:NGN, канад доллар:CAD, австрал доллар:AUD, новозеланд доллар:NZD,
сингапур доллар:SGD, гонконг доллар:HKD, чешск крон:CZK, шведск крон:SEK,
норвежск крон:NOK, датск крон:DKK, молдав ле:MDL, румын ле:RON`
  .replace(/\s+/g, " ")
  .split(", ")
  .map((entry): [string[], string] => {
    const [name, code] = entry.split(":");
    return [name.split(" "), code];
  });

const normalizeCurrencyText = (text: unknown): string =>
  String(text ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// 0 — exact word, 1 — declension (the word starts with the stem), 2 — abbreviation of 3+ letters.
const matchRank = (word: string, stem: string): number | undefined => {
  if (word === stem) return 0;
  if (word.startsWith(stem)) return 1;
  if (word.length >= 3 && stem.startsWith(word)) return 2;
  return undefined;
};

const readTag = (block: string, tagName: string): string => {
  const match = block.match(new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`));
  return match ? match[1].trim() : "";
};

const toIsoDate = (value: string): string => value.replace(/^(\d{2})\.(\d{2})\.(\d{4})$/, "$3-$2-$1");

type CodedError = Error & { code?: string; currency?: string };

export const cbrApiClient = {
  baseUrl: "https://www.cbr.ru",
  ratesPath: "/scripts/XML_daily.asp",

  // Russian name or ISO code → currency code (FR-3.4); undefined when unknown or ambiguous.
  resolveCurrency(text: string): string | undefined {
    const words = normalizeCurrencyText(text).split(" ").filter(Boolean);

    if (words.length === 0) {
      return undefined;
    }

    if (words.length === 1 && /^[a-z]{3}$/.test(words[0])) {
      return words[0].toUpperCase();
    }

    let best: { score: number; codes: Set<string> } | undefined;

    for (const [stems, code] of CURRENCY_NAMES) {
      if (stems.length !== words.length) {
        continue;
      }

      const ranks = words
        .map((word, index) => matchRank(word, stems[index]))
        .filter((rank): rank is number => rank !== undefined);

      if (ranks.length !== words.length) {
        continue;
      }

      const score = ranks.reduce((total, rank) => total + rank, 0);

      if (!best || score < best.score) {
        best = { score, codes: new Set([code]) };
      } else if (score === best.score) {
        best.codes.add(code);
      }
    }

    return best && best.codes.size === 1 ? [...best.codes][0] : undefined;
  },

  // Returns {date, rate}; throws an error with code "UNKNOWN_CURRENCY" when the service does not list a currency
  async getRate(from: string, to: string): Promise<{ date: string; rate: number }> {
    const fromCode = from.toUpperCase();
    const toCode = to.toUpperCase();
    const response = await fetch(`${this.baseUrl}${this.ratesPath}`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`CBR responded with HTTP ${response.status}`);
    }

    const xml = new TextDecoder("windows-1251").decode(await response.arrayBuffer());
    const valCurs = xml.match(/<ValCurs\b[^>]*Date="([^"]+)"[^>]*>/);

    if (!valCurs) {
      throw new Error(`CBR responded with HTTP ${response.status} but without a valid ValCurs list`);
    }

    const rates = new Map<string, number>();

    for (const block of xml.match(/<Valute\b[\s\S]*?<\/Valute>/g) ?? []) {
      const charCode = readTag(block, "CharCode").toUpperCase();
      const nominal = Number(readTag(block, "Nominal").replace(",", "."));
      const value = Number(readTag(block, "Value").replace(",", "."));

      if (/^[A-Z]{3}$/.test(charCode) && nominal > 0 && Number.isFinite(value)) {
        rates.set(charCode, value / nominal);
      }
    }

    if (rates.size === 0) {
      throw new Error(`CBR responded with HTTP ${response.status} but without currencies`);
    }

    const fromRate = fromCode === "RUB" ? 1 : rates.get(fromCode);
    const toRate = toCode === "RUB" ? 1 : rates.get(toCode);

    if (fromRate === undefined || toRate === undefined) {
      const currency = fromRate === undefined ? fromCode : toCode;
      const error = new Error(`CBR does not list currency: ${currency}`) as CodedError;
      error.code = "UNKNOWN_CURRENCY";
      error.currency = currency;
      throw error;
    }

    return { date: toIsoDate(valCurs[1]), rate: fromRate / toRate };
  },
};

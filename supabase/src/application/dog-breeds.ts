// Dog CEO breed paths -> Russian captions and input aliases (FR-2.2, FR-2.4).
// The dictionary belongs to the /dog use case: get-dog-use-case.ts is its only reader.
// A path is breed or breed/sub-breed (/breed/terrier/yorkshire/images/random); aliases are
// normalised before lookup (case, yo -> e, hyphens -> spaces, punctuation stripped).
export type DogBreedEntry = [path: string, name: string, aliases: string[]];

const BREEDS: DogBreedEntry[] = [
  ["corgi", "Корги", ["корги", "вельш корги"]],
  ["corgi/cardigan", "Корги-кардиган", ["корги кардиган", "кардиган"]],
  ["pembroke", "Вельш-корги пемброк", ["вельш корги пемброк", "пемброк"]],
  ["husky", "Хаски", ["хаски", "сибирский хаски"]],
  ["labrador", "Лабрадор", ["лабрадор", "лабрадор ретривер"]],
  ["retriever", "Ретривер", ["ретривер"]],
  ["retriever/golden", "Золотистый ретривер", ["золотистый ретривер", "голден ретривер"]],
  ["retriever/flatcoated", "Прямошёрстный ретривер", []],
  ["retriever/curly", "Кудрявый ретривер", []],
  ["retriever/chesapeake", "Чесапикский ретривер", []],
  ["labradoodle", "Лабрадудль", ["лабрадудль"]],
  ["pug", "Мопс", ["мопс"]],
  ["beagle", "Бигль", ["бигль"]],
  ["bulldog", "Бульдог", ["бульдог"]],
  ["bulldog/english", "Английский бульдог", ["английский бульдог"]],
  ["bulldog/french", "Французский бульдог", ["французский бульдог"]],
  ["bulldog/boston", "Бостон-терьер", ["бостон терьер"]],
  ["poodle", "Пудель", ["пудель"]],
  ["poodle/standard", "Большой пудель", ["большой пудель", "стандартный пудель"]],
  ["poodle/medium", "Пудель", []],
  ["poodle/miniature", "Карликовый пудель", ["карликовый пудель", "миниатюрный пудель"]],
  ["poodle/toy", "Той-пудель", ["той пудель"]],
  ["chihuahua", "Чихуахуа", ["чихуахуа", "чихуа хуа"]],
  ["dachshund", "Такса", ["такса"]],
  ["rottweiler", "Ротвейлер", ["ротвейлер"]],
  ["boxer", "Боксёр", ["боксер"]],
  ["german", "Овчарка", []],
  ["german/shepherd", "Немецкая овчарка", ["овчарка", "немецкая овчарка", "германская овчарка"]],
  ["ovcharka/caucasian", "Кавказская овчарка", ["кавказская овчарка"]],
  ["australian/shepherd", "Австралийская овчарка", ["австралийская овчарка"]],
  ["malamute", "Маламут", ["маламут", "аляскинский маламут"]],
  ["dalmatian", "Далматин", ["далматин", "далматинец"]],
  ["doberman", "Доберман", ["доберман"]],
  ["collie", "Колли", ["колли"]],
  ["collie/border", "Бордер-колли", ["бордер колли"]],
  ["sheepdog/shetland", "Шелти", ["шелти"]],
  ["pomeranian", "Померанский шпиц", ["шпиц", "померанский шпиц", "померанский"]],
  ["spitz/japanese", "Японский шпиц", ["японский шпиц"]],
  ["keeshond", "Кеесхонд", ["кеесхонд"]],
  ["akita", "Акита", ["акита", "акита ину"]],
  ["shiba", "Сиба-ину", ["сиба", "сиба ину"]],
  ["chow", "Чау-чау", ["чау чау", "чау"]],
  ["sharpei", "Шарпей", ["шарпей"]],
  ["stbernard", "Сенбернар", ["сенбернар"]],
  ["newfoundland", "Ньюфаундленд", ["ньюфаундленд"]],
  ["samoyed", "Самоед", ["самоед", "самоедская собака"]],
  ["leonberg", "Леонбергер", ["леонбергер"]],
  ["mountain/bernese", "Бернский зенненхунд", ["бернский зенненхунд"]],
  ["mountain/swiss", "Большой швейцарский зенненхунд", ["швейцарский зенненхунд"]],
  ["mastiff", "Мастиф", ["мастиф"]],
  ["mastiff/english", "Английский мастиф", ["английский мастиф"]],
  ["mastiff/tibetan", "Тибетский мастиф", ["тибетский мастиф"]],
  ["mastiff/bull", "Бульмастиф", ["бульмастиф"]],
  ["dane/great", "Немецкий дог", ["немецкий дог", "дог"]],
  ["borzoi", "Русская борзая", ["борзая", "русская борзая"]],
  ["hound/afghan", "Афганская борзая", ["афганская борзая"]],
  ["wolfhound/irish", "Ирландский волкодав", ["ирландский волкодав"]],
  ["whippet", "Уиппет", ["уиппет"]],
  ["greyhound/italian", "Левретка", ["левретка", "итальянский грейхаунд"]],
  ["saluki", "Салюки", ["салюки"]],
  ["hound/basset", "Бассет-хаунд", ["бассет", "бассет хаунд"]],
  ["hound/blood", "Бладхаунд", ["бладхаунд"]],
  ["otterhound", "Оттерхаунд", ["оттерхаунд"]],
  ["coonhound", "Кунхаунд", ["кунхаунд"]],
  ["spaniel", "Спаниель", ["спаниель"]],
  ["spaniel/cocker", "Кокер-спаниель", ["кокер спаниель"]],
  ["springer/english", "Спрингер-спаниель", ["спрингер спаниель", "английский спрингер спаниель"]],
  ["papillon", "Папильон", ["папильон"]],
  ["maltese", "Мальтийская болонка", ["мальтийская болонка", "мальтезе", "болонка"]],
  ["bolognese", "Болоньезе", ["болоньезе"]],
  ["pekinese", "Пекинес", ["пекинес"]],
  ["shihtzu", "Ши-тцу", ["ши тцу", "шитцу"]],
  ["lhasa", "Лхаса-апсо", ["лхаса апсо"]],
  ["terrier/yorkshire", "Йоркширский терьер", ["йоркширский терьер", "йоркшир терьер", "йорк"]],
  ["terrier/russell", "Джек-рассел-терьер", ["джек рассел", "джек рассел терьер", "рассел терьер"]],
  ["terrier/westhighland", "Вест-хайленд-уайт-терьер", ["вест хайленд уайт терьер", "вести"]],
  ["terrier/scottish", "Шотландский терьер", ["скотч терьер", "шотландский терьер"]],
  ["terrier/irish", "Ирландский терьер", ["ирландский терьер"]],
  ["terrier/border", "Бордер-терьер", ["бордер терьер"]],
  ["terrier/fox", "Фокстерьер", ["фокстерьер", "фокс терьер"]],
  ["terrier/cairn", "Керн-терьер", ["керн терьер"]],
  ["terrier/kerryblue", "Керри-блю-терьер", ["керри блю терьер"]],
  ["terrier/lakeland", "Лейкленд-терьер", ["лейкленд терьер"]],
  ["terrier/norfolk", "Норфолк-терьер", ["норфолк терьер"]],
  ["terrier/norwich", "Норвич-терьер", ["норвич терьер"]],
  ["terrier/patterdale", "Паттердейл-терьер", ["паттердейл терьер"]],
  ["terrier/sealyham", "Силихем-терьер", ["силихем терьер"]],
  ["terrier/tibetan", "Тибетский терьер", ["тибетский терьер"]],
  ["terrier/toy", "Той-терьер", ["той терьер", "русский той", "русский той терьер"]],
  ["terrier/australian", "Австралийский терьер", ["австралийский терьер"]],
  ["terrier/bedlington", "Бедлингтон-терьер", ["бедлингтон терьер"]],
  ["terrier/dandie", "Денди-динмонт-терьер", ["денди динмонт терьер"]],
  ["terrier/welsh", "Вельш-терьер", ["вельш терьер"]],
  ["bullterrier/staffordshire", "Стаффордширский бультерьер", ["стаффордширский бультерьер", "стаффорд", "стафф"]],
  ["bullterrier", "Бультерьер", ["бультерьер"]],
  ["pitbull", "Питбуль", ["питбуль", "питбультерьер"]],
  ["schnauzer", "Шнауцер", ["шнауцер"]],
  ["schnauzer/giant", "Ризеншнауцер", ["ризеншнауцер"]],
  ["schnauzer/miniature", "Цвергшнауцер", ["цвергшнауцер", "миниатюрный шнауцер"]],
  ["pinscher", "Пинчер", ["пинчер"]],
  ["pinscher/miniature", "Миниатюрный пинчер", ["миниатюрный пинчер"]],
  ["airedale", "Эрдельтерьер", ["эрдельтерьер", "эрдель"]],
  ["briard", "Бриар", ["бриар"]],
  ["bouvier", "Бувье", ["бувье"]],
  ["affenpinscher", "Аффенпинчер", ["аффенпинчер"]],
  ["brabancon", "Брабансон", ["брабансон"]],
  ["malinois", "Малинуа", ["малинуа"]],
  ["groenendael", "Грюнендаль", ["грюнендаль"]],
  ["tervuren", "Тервюрен", ["тервюрен"]],
  ["vizsla", "Выжла", ["выжла", "венгерская выжла"]],
  ["weimaraner", "Веймаранер", ["веймаранер"]],
  ["pointer/german", "Курцхаар", ["курцхаар", "немецкий курцхаар"]],
  ["setter/english", "Английский сеттер", ["английский сеттер"]],
  ["setter/irish", "Ирландский сеттер", ["ирландский сеттер"]],
  ["setter/gordon", "Шотландский сеттер", ["шотландский сеттер", "гордон сеттер"]],
  ["ridgeback/rhodesian", "Родезийский риджбек", ["родезийский риджбек", "риджбек"]],
  ["basenji", "Басенджи", ["басенджи"]],
  ["komondor", "Комондор", ["комондор", "командор"]],
  ["kuvasz", "Кувас", ["кувас"]],
  ["mudi", "Муди", ["муди"]],
  ["kelpie", "Келпи", ["келпи"]],
  ["australian/kelpie", "Австралийский келпи", ["австралийский келпи"]],
  ["finnish/lapphund", "Финский лаппхунд", ["финский лаппхунд"]],
  ["frise/bichon", "Бишон-фризе", ["бишон фризе", "бишон"]],
  ["havanese", "Гаванез", ["гаванский бишон", "гаванез"]],
  ["cotondetulear", "Котон-де-тулеар", ["котон де тулеар"]],
  ["cavapoo", "Кавапу", ["кавапу"]],
  ["cockapoo", "Кокапу", ["кокапу"]],
  ["mix", "Дворняжка", ["дворняжка", "дворняга", "метис", "беспородная"]],
  ["eskimo", "Американский эскимос", ["американский эскимос", "эскимос"]],
  ["mexicanhairless", "Мексиканская голая собака", ["мексиканская голая собака"]],
  ["schipperke", "Шипперке", ["шипперке"]],
  ["deerhound/scottish", "Шотландский дирхаунд", ["шотландский дирхаунд"]],
  ["elkhound/norwegian", "Норвежский элкхаунд", ["норвежский элкхаунд"]],
  ["buhund/norwegian", "Норвежский бухунд", ["норвежский бухунд"]],
  ["waterdog/spanish", "Испанская водяная собака", ["испанская водяная собака"]],
  ["puggle", "Паггль", ["паггль"]],
  ["bluetick", "Блютик", ["блютик"]],
  ["redbone", "Редбоун", ["редбоун"]],
  ["dingo", "Динго", ["динго"]],
  ["appenzeller", "Аппенцеллер", ["аппенцеллер"]],
  ["entlebucher", "Энтлебухер", ["энтлебухер"]],
  ["chinook", "Чинук", ["чинук"]],
  ["clumber", "Кламбер-спаниель", ["кламбер спаниель"]],
  ["pyrenees", "Пиренейская горная собака", ["пиренейская горная собака"]],
  ["african/wild", "Африканская дикая собака", []],
];

// FR-2.4: case, hyphens and punctuation do not matter; `/` is kept for a Latin sub-breed (terrier/yorkshire)
const normalizeBreedName = (text: unknown): string =>
  String(text ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[-–—]/g, " ")
    .replace(/[^\p{L}\p{N}\s/]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

// Built once per process from the breed dictionary (FR-2.2, FR-2.4).
const breedPaths = new Map<string, string>(
  BREEDS.flatMap(([path, , aliases]) => aliases.map((alias): [string, string] => [alias, path])),
);
const breedNames = new Map<string, string>(
  BREEDS.map(([path, name]): [string, string] => [path, name]),
);

// The image URL carries the breed with dashes: https://images.dog.ceo/breeds/terrier-yorkshire/<file>.jpg
const pathFromImageCode = (code: string): string => code.replace("-", "/");

export const dogBreeds = {
  // FR-2.4: a Russian breed name/synonym or a Latin code (optionally with a sub-breed) → service path.
  pathFor(text?: string): string | undefined {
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
  nameFor(breed?: string): string {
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
};

/**
 * O'zbekcha manzil formati (docs/13 §7): Yandex Geocoder javobi (`lang=ru_RU`) komponentlari →
 * **"Denov, Amir Temur ko'chasi, 11-uy"**.
 *
 * Yandex rasmiy tillarida o'zbek tili yo'q, shuning uchun ruscha (ba'zan o'zbek kirill) nomlar
 * lotinga o'giriladi, ko'cha turi o'zbekcha qo'shimchaga aylanadi va ruscha qaratqich
 * ("улица Амира Темура") soddalashtiriladi.
 */

export interface GeoComponent {
  /** Yandex `kind`: country, province, area, locality, district, street, house, other ... */
  kind: string;
  name: string;
}

export interface FormattedAddress {
  /** "Denov, Amir Temur ko'chasi, 11-uy" (bo'lagi yo'q bo'lsa — borlari). */
  text: string;
  /** Viloyat: "Surxondaryo" (UZ_REGIONS nomi) yoki null. */
  region: string | null;
  /** Tuman: "Denov tumani" yoki null. */
  district: string | null;
  /** Shahar/qishloq: "Denov". */
  locality: string | null;
  /** "Amir Temur ko'chasi". */
  street: string | null;
  /** "11-uy", "11A-uy", "11-uy, 2-bino". */
  house: string | null;
}

/* ------------------------------------------------------------------ transliteratsiya */

const VOWELS = new Set('аеёиоуыэюяўaeiouАЕЁИОУЫЭЮЯЎ');

/** Bitta harf (е, ц dan tashqari — ular kontekstga bog'liq). */
const LETTERS: Readonly<Record<string, string>> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  ё: 'yo',
  ж: 'j',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'x',
  ч: 'ch',
  ш: 'sh',
  щ: 'sh',
  ъ: "'",
  ы: 'i',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  ў: "o'",
  қ: 'q',
  ғ: "g'",
  ҳ: 'h',
};

function isCyrillicUpper(ch: string): boolean {
  return ch !== ch.toLowerCase();
}

function applyCase(latin: string, upper: boolean, nextUpper: boolean): string {
  if (!upper || latin === '') return latin;
  // "Ш" so'z boshida → "Sh", butun so'z katta harfda bo'lsa → "SH".
  return nextUpper ? latin.toUpperCase() : latin.charAt(0).toUpperCase() + latin.slice(1);
}

/**
 * Kirill (rus / o'zbek) → o'zbek lotin (2023 qoidalari, apostrof — `'`).
 * е: so'z boshida va unlidan keyin → ye; ц: unlidan keyin → ts, aks holda → s.
 */
export function transliterateToLatin(input: string): string {
  let out = '';
  const chars = Array.from(input);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i] ?? '';
    const lower = ch.toLowerCase();
    const prev = i > 0 ? (chars[i - 1] ?? '') : '';
    const next = chars[i + 1] ?? '';
    const prevIsLetter = /\p{L}/u.test(prev);
    let latin: string | undefined;
    if (lower === 'е') {
      latin = !prevIsLetter || VOWELS.has(prev) || prev === 'ь' || prev === 'ъ' ? 'ye' : 'e';
    } else if (lower === 'ц') {
      latin = prevIsLetter && VOWELS.has(prev) ? 'ts' : 's';
    } else {
      latin = LETTERS[lower];
    }
    if (latin === undefined) {
      out += ch;
      continue;
    }
    const upper = isCyrillicUpper(ch);
    const nextUpper = /\p{L}/u.test(next) && isCyrillicUpper(next);
    out += applyCase(latin, upper, nextUpper);
  }
  return out;
}

/* ------------------------------------------------------------------ ma'lum nomlar */

/**
 * Ruscha shakli o'zbekchadan farq qiladigan nomlar (transliteratsiya yetmaydi).
 * Kalit — kirill, kichik harf, qaratqichsiz.
 */
const KNOWN_WORDS: Readonly<Record<string, string>> = {
  ташкент: 'Toshkent',
  термез: 'Termiz',
  денау: 'Denov',
  шерабад: 'Sherobod',
  шурчи: "Sho'rchi",
  кумкурган: "Qumqo'rg'on",
  джаркурган: "Jarqo'rg'on",
  байсун: 'Boysun',
  алтынсай: 'Oltinsoy',
  музрабад: 'Muzrabot',
  кизирик: 'Qiziriq',
  ангор: 'Angor',
  узун: 'Uzun',
  самарканд: 'Samarqand',
  бухара: 'Buxoro',
  фергана: "Farg'ona",
  андижан: 'Andijon',
  наманган: 'Namangan',
  карши: 'Qarshi',
  навои: 'Navoiy',
  джизак: 'Jizzax',
  гулистан: 'Guliston',
  нукус: 'Nukus',
  ургенч: 'Urganch',
  хорезм: 'Xorazm',
  чирчик: 'Chirchiq',
  ангрен: 'Angren',
  алмалык: 'Olmaliq',
  коканд: "Qo'qon",
  маргилан: "Marg'ilon",
  шахрисабз: 'Shahrisabz',
  китаб: 'Kitob',
  чиланзар: 'Chilonzor',
  юнусабад: 'Yunusobod',
  яккасарай: 'Yakkasaroy',
  шайхантахур: 'Shayxontohur',
  алмазар: 'Olmazor',
  мирабад: 'Mirobod',
  сергели: 'Sergeli',
  учтепа: 'Uchtepa',
  бектемир: 'Bektemir',
  яшнабад: 'Yashnobod',
  янгихаёт: 'Yangihayot',
  улугбек: "Ulug'bek",
  бабур: 'Bobur',
  мукими: 'Muqimiy',
  фуркат: 'Furqat',
  беруни: 'Beruniy',
  хамза: 'Hamza',
  мустакиллик: 'Mustaqillik',
  дустлик: "Do'stlik",
  истиклол: 'Istiqlol',
  гафур: "G'afur",
  гулям: "G'ulom",
  кадыри: 'Qodiriy',
  амир: 'Amir',
  темур: 'Temur',
  алишер: 'Alisher',
  шараф: 'Sharaf',
  рашидов: 'Rashidov',
  ибн: 'Ibn',
  сино: 'Sino',
  сина: 'Sino',
  тараккиёт: 'Taraqqiyot',
  богишамол: "Bog'ishamol",
  бунёдкор: 'Bunyodkor',
  катартал: 'Qatortol',
  кушбеги: "Qo'shbegi",
  шота: 'Shota',
  руставели: 'Rustaveli',
  сариасия: 'Sariosiyo',
};

/** Viloyat (Yandex `province`) → UZ_REGIONS nomi. */
const PROVINCES: readonly (readonly [RegExp, string])[] = [
  [/сурхандар/i, 'Surxondaryo'],
  [/кашкадар/i, 'Qashqadaryo'],
  [/самарканд/i, 'Samarqand'],
  [/бухар/i, 'Buxoro'],
  [/навои/i, 'Navoiy'],
  [/джизак/i, 'Jizzax'],
  [/сырдар/i, 'Sirdaryo'],
  [/ферган/i, "Farg'ona"],
  [/андижан/i, 'Andijon'],
  [/наманган/i, 'Namangan'],
  [/хорезм/i, 'Xorazm'],
  [/каракалпак/i, "Qoraqalpog'iston"],
  [/ташкентская/i, 'Toshkent viloyati'],
  [/^ташкент$/i, 'Toshkent shahri'],
];

/* ------------------------------------------------------------------ ko'cha */

/** Ruscha ko'cha turi → o'zbekcha qo'shimcha. Tartib muhim: uzunroq birinchi. */
const STREET_TYPES: readonly (readonly [RegExp, string])[] = [
  [/^(улица|ул\.?|кўчаси|кучаси)$/i, "ko'chasi"],
  [/^(проспект|пр-т|пр\.?|шоҳ кўчаси)$/i, "shoh ko'chasi"],
  [/^(переулок|пер\.?|тор кўчаси)$/i, "tor ko'chasi"],
  [/^(проезд)$/i, "o'tish yo'li"],
  [/^(тупик|берк кўчаси)$/i, "berk ko'chasi"],
  [/^(массив|микрорайон|мкр\.?|мавзеси|мавзе|квартал)$/i, 'mavzesi'],
  [/^(махалля|махалла|маҳалла|маҳалласи|мфй)$/i, 'mahallasi'],
  [/^(площадь|майдони)$/i, 'maydoni'],
  [/^(бульвар|хиёбони)$/i, 'xiyoboni'],
  [/^(шоссе)$/i, 'shossesi'],
  [/^(набережная)$/i, 'sohili'],
  [/^(тракт|йўли)$/i, "yo'li"],
];

const ORDINAL_RE = /^(\d+)-?(й|я|е|ый|ий|ая|ое)?$/i;

function streetTypeSuffix(word: string): string | null {
  for (const [re, suffix] of STREET_TYPES) if (re.test(word)) return suffix;
  return null;
}

/** Ruscha qaratqich kelishigini bosh kelishikka (faqat nomlar uchun, ehtiyotkor qoidalar). */
function nominative(word: string): string {
  const lower = word.toLowerCase();
  if (KNOWN_WORDS[lower]) return word;
  // Рашидова → Рашидов, Ленина → Ленин
  if (/(ов|ев|ин|ын)а$/i.test(word)) return word.slice(0, -1);
  // Хамзы → Хамза
  if (/[^аеёиоуыэюя]ы$/i.test(word)) return `${word.slice(0, -1)}а`;
  // Амира → Амир, Темура → Темур, Улугбека → Улугбек
  if (/[бвгджзклмнпрстфхцчшщқғҳ]а$/i.test(word)) {
    const base = word.slice(0, -1).toLowerCase();
    if (KNOWN_WORDS[base] || base.length >= 3) return word.slice(0, -1);
  }
  return word;
}

function latinWord(word: string): string {
  const known = KNOWN_WORDS[word.toLowerCase()];
  if (known) return known;
  // Defisli: "Мирзо-Улугбек" → "Mirzo Ulug'bek"
  if (word.includes('-') && /\p{L}-\p{L}/u.test(word)) {
    return word
      .split('-')
      .map((w) => latinWord(w))
      .join(' ');
  }
  return transliterateToLatin(word);
}

function latinName(words: readonly string[], genitive: boolean): string {
  return words
    .filter((w) => !/^имени$/i.test(w))
    .map((w) => latinWord(genitive && /^\p{Lu}/u.test(w) ? nominative(w) : w))
    .join(' ');
}

/** "улица Амира Темура" → "Amir Temur ko'chasi"; "1-й проезд Навои" → "Navoiy 1-o'tish yo'li". */
export function formatStreet(raw: string): string {
  const words = raw.trim().split(/\s+/).filter(Boolean);
  let ordinal: string | null = null;
  let suffix: string | null = null;
  let russianType = false;
  const rest: string[] = [];
  for (const w of words) {
    const ord = ORDINAL_RE.exec(w);
    if (ord && ordinal === null && rest.length === 0) {
      ordinal = ord[1] ?? null;
      continue;
    }
    const t: string | null = suffix === null ? streetTypeSuffix(w) : null;
    if (t !== null) {
      suffix = t;
      russianType = /[а-яё]/i.test(w) && !/[ўқғҳ]/i.test(w) && !/(си|ни|ли)$/i.test(w);
      continue;
    }
    rest.push(w);
  }
  const name = latinName(rest, russianType);
  if (suffix === null) return ordinal ? `${name} ${ordinal}` : name;
  if (suffix === 'mavzesi' && ordinal) return `${name}-${ordinal} mavzesi`.trim();
  return [name, ordinal ? `${ordinal}-${suffix}` : suffix].filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ uy */

/** "11" → "11-uy", "11А" → "11A-uy", "11 корпус 2" / "11к2" → "11-uy, 2-bino", "11/1" → "11/1-uy". */
export function formatHouse(raw: string): string {
  const s = raw.trim().replace(/\s+/g, ' ');
  const m =
    /^(\d+(?:\/\d+)?)\s*([а-яёa-z])?(?:\s*(?:,\s*)?(?:корпус|корп\.?|к|строение|стр\.?|с)\s*(\d+))?$/i.exec(
      s,
    );
  if (!m) return `${transliterateToLatin(s)}-uy`;
  const num = m[1] ?? '';
  const letter = m[2] ? transliterateToLatin(m[2]).toUpperCase() : '';
  const house = `${num}${letter}-uy`;
  return m[3] ? `${house}, ${m[3]}-bino` : house;
}

/* ------------------------------------------------------------------ tuman, shahar */

/** "Денауский район" → "Denov tumani"; "Юнусабадский район" → "Yunusobod tumani". */
export function formatDistrict(raw: string): string {
  const m = /^(.+?)(?:ский|ской|цкий|ий)\s+район$/i.exec(raw.trim());
  if (m?.[1]) {
    const base = m[1];
    // Sifatdosh asosidan nomni tiklash: "Шурчин" → "Шурчи", "Сариасий" → "Сариасия".
    const candidates = [base, `${base}а`, base.replace(/н$/i, ''), base.replace(/й$/i, 'я')];
    const known = candidates.find((c) => KNOWN_WORDS[c.toLowerCase()]);
    return `${latinWord(known ?? base)} tumani`;
  }
  const t = /^(.+?)\s+(?:тумани|туман)$/i.exec(raw.trim());
  if (t?.[1]) return `${latinWord(t[1])} tumani`;
  return latinName(raw.trim().split(/\s+/), false);
}

/** "Денау" → "Denov"; "посёлок городского типа Шурчи" → "Sho'rchi". */
export function formatLocality(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(
      /^(город|г\.|посёлок городского типа|поселок городского типа|посёлок|поселок|кишлак|село|аул|шаҳар|қишлоқ)\s+/i,
      '',
    );
  return latinName(cleaned.split(/\s+/), false);
}

export function formatRegion(raw: string): string | null {
  for (const [re, name] of PROVINCES) if (re.test(raw.trim())) return name;
  return null;
}

/* ------------------------------------------------------------------ asosiy */

/** Yandex komponentlari → o'zbekcha manzil. */
export function formatUzAddress(components: readonly GeoComponent[]): FormattedAddress {
  const pick = (kind: string) => components.filter((c) => c.kind === kind).map((c) => c.name);
  const provinces = pick('province');
  const areas = pick('area');
  const localities = pick('locality');
  const districts = pick('district');
  const streets = pick('street');
  const houses = pick('house');

  let region: string | null = null;
  for (const p of provinces) region = formatRegion(p) ?? region;

  const areaDistrict = areas.find((a) => /район|туман/i.test(a));
  const cityDistrict = districts.find((d) => /район|туман/i.test(d));
  const district = areaDistrict
    ? formatDistrict(areaDistrict)
    : cityDistrict
      ? formatDistrict(cityDistrict)
      : null;

  // Eng aniq aholi punkti (oxirgisi): "Денау" yoki qishloq.
  const localityRaw = localities.at(-1) ?? null;
  const locality = localityRaw ? formatLocality(localityRaw) : null;

  // Ko'cha bo'lmasa — mavze/mahalla (district turidagi, "район" emas).
  const streetRaw =
    streets.at(-1) ?? districts.filter((d) => !/район|туман/i.test(d)).at(-1) ?? null;
  const street = streetRaw ? formatStreet(streetRaw) : null;
  const houseRaw = houses.at(-1) ?? null;
  const house = houseRaw ? formatHouse(houseRaw) : null;

  const place = locality ?? district ?? region;
  const text = [place, street, house].filter((p): p is string => Boolean(p)).join(', ');
  return { text, region, district, locality, street, house };
}

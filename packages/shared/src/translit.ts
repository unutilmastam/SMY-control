/**
 * O'zbek lotin → kirill (bot xabarlari `uz-Cyrl` foydalanuvchilar uchun, docs/12 §4).
 * Qoidalar: sh/ch/o'/g'/ya/yo/yu/ye; so'z boshidagi "e" → "э"; "ts" — o'zgarmaydi (т+с).
 * Raqam, belgilar va HTML teglari (`<b>`) o'zgarmaydi.
 */
const APOS = "'‘’ʻʼ`";

const DIGRAPHS: Readonly<Record<string, string>> = {
  sh: 'ш',
  ch: 'ч',
  ya: 'я',
  yo: 'ё',
  yu: 'ю',
  ye: 'е',
};

const SINGLE: Readonly<Record<string, string>> = {
  a: 'а',
  b: 'б',
  d: 'д',
  e: 'е',
  f: 'ф',
  g: 'г',
  h: 'ҳ',
  i: 'и',
  j: 'ж',
  k: 'к',
  l: 'л',
  m: 'м',
  n: 'н',
  o: 'о',
  p: 'п',
  q: 'қ',
  r: 'р',
  s: 'с',
  t: 'т',
  u: 'у',
  v: 'в',
  x: 'х',
  y: 'й',
  z: 'з',
  c: 'с',
  w: 'в',
};

const isUpper = (ch: string) => ch !== ch.toLowerCase();
const isLatinLetter = (ch: string) => /[a-z]/i.test(ch);

function withCase(cyr: string, upper: boolean): string {
  return upper ? cyr.toUpperCase() : cyr;
}

export function latinToCyrillic(input: string): string {
  let out = '';
  let inTag = false;
  const chars = Array.from(input);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i] ?? '';
    if (ch === '<') inTag = true;
    if (inTag) {
      out += ch;
      if (ch === '>') inTag = false;
      continue;
    }
    // HTML entity (&amp;) va havolalar o'zgarmaydi.
    if (ch === '&') {
      const semi = input.indexOf(';', i);
      if (semi > i && semi - i < 8) {
        out += chars.slice(i, semi + 1).join('');
        i = semi;
        continue;
      }
    }
    if (!isLatinLetter(ch)) {
      // So'z ichidagi apostrof (o', g' dan tashqari) — ъ.
      if (
        APOS.includes(ch) &&
        isLatinLetter(chars[i - 1] ?? '') &&
        isLatinLetter(chars[i + 1] ?? '')
      )
        out += 'ъ';
      else out += ch;
      continue;
    }
    const lower = ch.toLowerCase();
    const next = chars[i + 1] ?? '';
    const upper = isUpper(ch);
    // o' / g'
    if ((lower === 'o' || lower === 'g') && APOS.includes(next) && next !== '') {
      out += withCase(lower === 'o' ? 'ў' : 'ғ', upper);
      i += 1;
      continue;
    }
    const pair = lower + next.toLowerCase();
    const di = DIGRAPHS[pair];
    // "yo'" — й + ў ("yo" emas).
    if (di && !(pair === 'yo' && APOS.includes(chars[i + 2] ?? '_'))) {
      out += withCase(di, upper);
      i += 1;
      continue;
    }
    const prev = chars[i - 1] ?? '';
    if (lower === 'e' && !isLatinLetter(prev)) {
      out += withCase('э', upper);
      continue;
    }
    out += withCase(SINGLE[lower] ?? ch, upper);
  }
  return out;
}

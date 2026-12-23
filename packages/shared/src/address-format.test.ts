import { describe, expect, it } from 'vitest';
import {
  formatDistrict,
  formatHouse,
  formatStreet,
  formatUzAddress,
  transliterateToLatin,
  type GeoComponent,
} from './address-format';

const UZ: GeoComponent = { kind: 'country', name: 'Узбекистан' };
const SURX: GeoComponent = { kind: 'province', name: 'Сурхандарьинская область' };
const TASH: GeoComponent = { kind: 'province', name: 'Ташкент' };

function addr(
  locality: string | null,
  street: string | null,
  house: string | null,
  extra: GeoComponent[] = [SURX],
): GeoComponent[] {
  return [
    UZ,
    ...extra,
    ...(locality ? [{ kind: 'locality', name: locality }] : []),
    ...(street ? [{ kind: 'street', name: street }] : []),
    ...(house ? [{ kind: 'house', name: house }] : []),
  ];
}

describe('transliterateToLatin', () => {
  it.each([
    ['Ташкент', 'Tashkent'],
    ['Шерабад', 'Sherabad'],
    ['Чорсу', 'Chorsu'],
    ['Ёшлик', 'Yoshlik'],
    ['Юлдуз', 'Yulduz'],
    ['Янгиобод', 'Yangiobod'],
    ['Ўзбекистон', "O'zbekiston"],
    ['Қўқон', "Qo'qon"],
    ['Ғалаба', "G'alaba"],
    ['Ҳамза', 'Hamza'],
    ['Ер', 'Yer'],
    ['Тоета', 'Toyeta'],
    ['Цемент', 'Sement'],
    ['Акация', 'Akatsiya'],
    ['ШАРОФ', 'SHAROF'],
    ['Маъмур', "Ma'mur"],
  ])('%s → %s', (input, expected) => {
    expect(transliterateToLatin(input)).toBe(expected);
  });

  it('lotin va raqamlar o`zgarmaydi', () => {
    expect(transliterateToLatin('Amir Temur 11A')).toBe('Amir Temur 11A');
  });
});

describe('formatHouse', () => {
  it.each([
    ['11', '11-uy'],
    ['11А', '11A-uy'],
    ['11а', '11A-uy'],
    ['11/1', '11/1-uy'],
    ['11 корпус 2', '11-uy, 2-bino'],
    ['11к2', '11-uy, 2-bino'],
    ['24с1', '24-uy, 1-bino'],
    ['5Б', '5B-uy'],
  ])('%s → %s', (input, expected) => {
    expect(formatHouse(input)).toBe(expected);
  });
});

describe('formatStreet', () => {
  it.each([
    ['улица Амира Темура', "Amir Temur ko'chasi"],
    ['улица Алишера Навои', "Alisher Navoiy ko'chasi"],
    ['улица Шарафа Рашидова', "Sharaf Rashidov ko'chasi"],
    ['улица Мустакиллик', "Mustaqillik ko'chasi"],
    ['проспект Амира Темура', "Amir Temur shoh ko'chasi"],
    ['проспект Мустакиллик', "Mustaqillik shoh ko'chasi"],
    ['переулок Навои', "Navoiy tor ko'chasi"],
    ['1-й переулок Навои', "Navoiy 1-tor ko'chasi"],
    ['2-й проезд Бабура', "Bobur 2-o'tish yo'li"],
    ['тупик Фуркат', "Furqat berk ko'chasi"],
    ['улица Хамзы', "Hamza ko'chasi"],
    ['улица Ибн Сины', "Ibn Sino ko'chasi"],
    ['улица имени Улугбека', "Ulug'bek ko'chasi"],
    ['Амир Темур кўчаси', "Amir Temur ko'chasi"],
    ['Навоий кўчаси', "Navoiy ko'chasi"],
    ['улица Гафура Гуляма', "G'afur G'ulom ko'chasi"],
    ['площадь Мустакиллик', 'Mustaqillik maydoni'],
    ['массив Юнусабад', 'Yunusobod mavzesi'],
    ['махалля Дустлик', "Do'stlik mahallasi"],
    ['Кольцевая дорога', 'Kolsevaya doroga'],
  ])('%s → %s', (input, expected) => {
    expect(formatStreet(input)).toBe(expected);
  });
});

describe('formatDistrict', () => {
  it.each([
    ['Денауский район', 'Denov tumani'],
    ['Термезский район', 'Termiz tumani'],
    ['Шерабадский район', 'Sherobod tumani'],
    ['Юнусабадский район', 'Yunusobod tumani'],
    ['Мирзо-Улугбекский район', "Mirzo Ulug'bek tumani"],
    ['Чиланзарский район', 'Chilonzor tumani'],
    ['Шурчинский район', "Sho'rchi tumani"],
    ['Сариасийский район', 'Sariosiyo tumani'],
    ['Денов тумани', 'Denov tumani'],
  ])('%s → %s', (input, expected) => {
    expect(formatDistrict(input)).toBe(expected);
  });
});

describe('formatUzAddress — haqiqiy namunalar (docs/13 §7)', () => {
  it.each<[string, GeoComponent[], string]>([
    // Denov
    [
      'Denov, Amir Temur',
      addr('Денау', 'улица Амира Темура', '11'),
      "Denov, Amir Temur ko'chasi, 11-uy",
    ],
    [
      'Denov, Navoiy',
      addr('Денау', 'улица Алишера Навои', '24А'),
      "Denov, Alisher Navoiy ko'chasi, 24A-uy",
    ],
    [
      'Denov, Mustaqillik',
      addr('Денау', 'улица Мустакиллик', '3'),
      "Denov, Mustaqillik ko'chasi, 3-uy",
    ],
    [
      'Denov, Rashidov',
      addr('Денау', 'улица Шарафа Рашидова', '102'),
      "Denov, Sharaf Rashidov ko'chasi, 102-uy",
    ],
    ['Denov, Hamza', addr('Денау', 'улица Хамзы', '7'), "Denov, Hamza ko'chasi, 7-uy"],
    [
      'Denov, uzb kirill',
      addr('Денов', 'Амир Темур кўчаси', '15'),
      "Denov, Amir Temur ko'chasi, 15-uy",
    ],
    ['Denov, uysiz', addr('Денау', 'улица Амира Темура', null), "Denov, Amir Temur ko'chasi"],
    ['Denov, tor', addr('Денау', '1-й переулок Навои', '4'), "Denov, Navoiy 1-tor ko'chasi, 4-uy"],
    // Termiz
    [
      'Termiz, Amir Temur',
      addr('Термез', 'улица Амира Темура', '1'),
      "Termiz, Amir Temur ko'chasi, 1-uy",
    ],
    [
      'Termiz, Al-Hakim',
      addr('Термез', 'улица Ат-Термизи', '28'),
      "Termiz, At Termizi ko'chasi, 28-uy",
    ],
    [
      'Termiz, Islom Karimov',
      addr('Термез', 'улица Ислама Каримова', '45'),
      "Termiz, Islam Karimov ko'chasi, 45-uy",
    ],
    [
      'Termiz, Navoiy',
      addr('Термез', 'улица Алишера Навои', '31/2'),
      "Termiz, Alisher Navoiy ko'chasi, 31/2-uy",
    ],
    ['Termiz, Beruniy', addr('Термез', 'улица Беруни', '9'), "Termiz, Beruniy ko'chasi, 9-uy"],
    ['Termiz, Furqat', addr('Термез', 'улица Фуркат', '16'), "Termiz, Furqat ko'chasi, 16-uy"],
    ['Termiz, mavze', addr('Термез', 'массив Олтин Водий', null), 'Termiz, Oltin Vodiy mavzesi'],
    [
      'Termiz, korpus',
      addr('Термез', 'улица Мустакиллик', '12 корпус 3'),
      "Termiz, Mustaqillik ko'chasi, 12-uy, 3-bino",
    ],
    // Sherobod
    [
      'Sherobod, Amir Temur',
      addr('Шерабад', 'улица Амира Темура', '56'),
      "Sherobod, Amir Temur ko'chasi, 56-uy",
    ],
    ['Sherobod, Navoiy', addr('Шерабад', 'улица Навои', '8'), "Sherobod, Navoiy ko'chasi, 8-uy"],
    ['Sherobod, Bobur', addr('Шерабад', 'улица Бабура', '20'), "Sherobod, Bobur ko'chasi, 20-uy"],
    [
      'Sherobod, Istiqlol',
      addr('Шерабад', 'улица Истиклол', '2Б'),
      "Sherobod, Istiqlol ko'chasi, 2B-uy",
    ],
    // Surxondaryo boshqa
    ["Sho'rchi", addr('Шурчи', 'улица Мустакиллик', '14'), "Sho'rchi, Mustaqillik ko'chasi, 14-uy"],
    ['Boysun', addr('Байсун', 'улица Амира Темура', '5'), "Boysun, Amir Temur ko'chasi, 5-uy"],
    ["Qumqo'rg'on", addr('Кумкурган', 'улица Навои', '33'), "Qumqo'rg'on, Navoiy ko'chasi, 33-uy"],
    [
      "Jarqo'rg'on",
      addr('Джаркурган', 'улица Улугбека', '7А'),
      "Jarqo'rg'on, Ulug'bek ko'chasi, 7A-uy",
    ],
    [
      'qishloq (shahar yo`q, tuman bor)',
      [
        UZ,
        SURX,
        { kind: 'area', name: 'Денауский район' },
        { kind: 'street', name: 'улица Дустлик' },
      ],
      "Denov tumani, Do'stlik ko'chasi",
    ],
    [
      'qishloq nomi',
      [
        UZ,
        SURX,
        { kind: 'area', name: 'Денауский район' },
        { kind: 'locality', name: 'кишлак Хазарбаг' },
        { kind: 'house', name: '3' },
      ],
      'Xazarbag, 3-uy',
    ],
    // Toshkent
    [
      'Toshkent, Amir Temur shoh',
      addr('Ташкент', 'проспект Амира Темура', '4', [TASH]),
      "Toshkent, Amir Temur shoh ko'chasi, 4-uy",
    ],
    [
      'Toshkent, Navoiy',
      addr('Ташкент', 'улица Алишера Навои', '30', [TASH]),
      "Toshkent, Alisher Navoiy ko'chasi, 30-uy",
    ],
    [
      'Toshkent, Bobur',
      addr('Ташкент', 'улица Бабура', '17', [TASH]),
      "Toshkent, Bobur ko'chasi, 17-uy",
    ],
    [
      'Toshkent, Shota Rustaveli',
      addr('Ташкент', 'улица Шота Руставели', '53', [TASH]),
      "Toshkent, Shota Rustaveli ko'chasi, 53-uy",
    ],
    [
      'Toshkent, Mustaqillik maydoni',
      addr('Ташкент', 'площадь Мустакиллик', null, [TASH]),
      'Toshkent, Mustaqillik maydoni',
    ],
    [
      "Toshkent, G'afur G'ulom",
      addr('Ташкент', 'улица Гафура Гуляма', '18', [TASH]),
      "Toshkent, G'afur G'ulom ko'chasi, 18-uy",
    ],
    [
      'Toshkent, Muqimiy',
      addr('Ташкент', 'улица Мукими', '166', [TASH]),
      "Toshkent, Muqimiy ko'chasi, 166-uy",
    ],
    [
      'Toshkent, Qodiriy',
      addr('Ташкент', 'улица Абдуллы Кадыри', '1', [TASH]),
      "Toshkent, Abdulla Qodiriy ko'chasi, 1-uy",
    ],
    [
      'Toshkent, mavze (kvartal) uysiz',
      [
        UZ,
        TASH,
        { kind: 'locality', name: 'Ташкент' },
        { kind: 'district', name: 'Юнусабадский район' },
        { kind: 'district', name: 'массив Юнусабад' },
        { kind: 'house', name: '19' },
      ],
      'Toshkent, Yunusobod mavzesi, 19-uy',
    ],
    [
      'Toshkent, Chilonzor',
      addr('Ташкент', 'улица Бунёдкор', '42', [TASH]),
      "Toshkent, Bunyodkor ko'chasi, 42-uy",
    ],
    [
      'Toshkent, Ibn Sino',
      addr('Ташкент', 'улица Ибн Сины', '1', [TASH]),
      "Toshkent, Ibn Sino ko'chasi, 1-uy",
    ],
    [
      'Toshkent, tor ko`cha',
      addr('Ташкент', '2-й переулок Катартал', '6', [TASH]),
      "Toshkent, Qatortol 2-tor ko'chasi, 6-uy",
    ],
    [
      'Toshkent, berk',
      addr('Ташкент', 'тупик Кушбеги', '3', [TASH]),
      "Toshkent, Qo'shbegi berk ko'chasi, 3-uy",
    ],
    [
      'Toshkent, Taraqqiyot',
      addr('Ташкент', 'улица Тараккиёт', '21', [TASH]),
      "Toshkent, Taraqqiyot ko'chasi, 21-uy",
    ],
    // Boshqa shaharlar
    [
      'Samarqand',
      addr('Самарканд', 'улица Амира Темура', '9', []),
      "Samarqand, Amir Temur ko'chasi, 9-uy",
    ],
    ['Qarshi', addr('Карши', 'улица Мустакиллик', '10', []), "Qarshi, Mustaqillik ko'chasi, 10-uy"],
    ['faqat shahar', [UZ, SURX, { kind: 'locality', name: 'Денау' }], 'Denov'],
    ['faqat viloyat', [UZ, SURX], 'Surxondaryo'],
  ])('%s', (_name, components, expected) => {
    expect(formatUzAddress(components).text).toBe(expected);
  });

  it('viloyat va tuman alohida qaytadi', () => {
    const r = formatUzAddress([
      UZ,
      SURX,
      { kind: 'area', name: 'Денауский район' },
      { kind: 'locality', name: 'Денау' },
      { kind: 'street', name: 'улица Амира Темура' },
      { kind: 'house', name: '11' },
    ]);
    expect(r).toEqual({
      text: "Denov, Amir Temur ko'chasi, 11-uy",
      region: 'Surxondaryo',
      district: 'Denov tumani',
      locality: 'Denov',
      street: "Amir Temur ko'chasi",
      house: '11-uy',
    });
  });

  it('bo`sh komponentlar — bo`sh matn', () => {
    expect(formatUzAddress([]).text).toBe('');
  });
});

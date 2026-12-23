import { createContext, useContext } from 'react';

/**
 * Umumiy komponentlarning ichki matnlari (yopish, tanlang, qayta urinish ...).
 * packages/ui i18n'ga bog'liq emas: standart — o'zbekcha (lotin); ilovada core joriy tildagi
 * matnlarni `UiStringsProvider` orqali beradi (B19 — to'liq tarjima: ru, uz-Cyrl).
 */
export const UI_STRINGS_UZ = {
  close: 'Yopish',
  confirm: 'Tasdiqlash',
  cancel: 'Bekor qilish',
  choose: 'Tanlang',
  search: 'Qidirish…',
  nothingFound: 'Hech narsa topilmadi',
  errorTitle: 'Xatolik yuz berdi',
  errorText: "Ma'lumotni yuklab bo'lmadi. Internet aloqasini tekshirib, qayta urinib ko'ring.",
  retry: 'Qayta urinish',
  loading: 'Yuklanmoqda',
  showPassword: "Parolni ko'rsatish",
  hidePassword: 'Parolni yashirish',
  signature: 'Imzo maydoni',
  takePhoto: 'Rasm olish',
  retakePhoto: 'Qayta olish',
  removePhoto: "O'chirish",
  photoError: "Rasmni o'qib bo'lmadi. Qayta urinib ko'ring.",
  decrease: 'Kamaytirish',
  increase: "Ko'paytirish",
  enterQty: 'Miqdorni kiritish',
  mainMenu: 'Asosiy menyu',
  more: "Ko'proq",
  newItems: 'ta yangi',
  navInstallTitle: 'Yandex Navigator kerak',
  navInstallText:
    "Yo'lni ko'rsatish uchun telefoningizga Yandex Navigator ilovasini o'rnating. O'rnatgach, tugmani qayta bosing.",
  navAppStore: "App Store'dan o'rnatish",
  navGooglePlay: "Google Play'dan o'rnatish",
};

export type UiStrings = { readonly [K in keyof typeof UI_STRINGS_UZ]: string };

const UiStringsContext = createContext<UiStrings>(UI_STRINGS_UZ);

export const UiStringsProvider = UiStringsContext.Provider;

export function useUiStrings(): UiStrings {
  return useContext(UiStringsContext);
}

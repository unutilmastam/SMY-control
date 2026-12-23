import { LOCALES, type Locale } from '@smy/shared';
import i18next, { type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Messages } from './uz';
import { uzCore } from './uz-core';
import type { uzPages } from './uz-pages';

export const LOCALE_STORAGE_KEY = 'barff-locale';
export const DEFAULT_LOCALE: Locale = 'uz';

export const LOCALE_LABELS: Readonly<Record<Locale, string>> = {
  uz: "O'zbekcha",
  'uz-Cyrl': 'Ўзбекча',
  ru: 'Русский',
};

/**
 * Asosiy til (uz) bundle ichida; ru va uz-Cyrl — alohida chunk, kerak bo'lganda yuklanadi
 * (docs/15 §C: boshlang'ich JS ≤ 180 KB).
 */
const loaders: Readonly<Record<Exclude<Locale, 'uz'>, () => Promise<Messages>>> = {
  ru: () => import('./ru').then((m) => m.ru),
  'uz-Cyrl': () => import('./uz-Cyrl').then((m) => m.uzCyrl),
};

type PageMessages = typeof uzPages;
let pageMessagesLoaded: PageMessages | null = null;
let pageMessages: Promise<void> = Promise.resolve();

/** Sahifa bo'limlari (uz-pages) — lazy chunk; birinchi yuklangach keyingi instansiyalarga sinxron. */
function attachPageMessages(instance: i18n): Promise<void> {
  if (pageMessagesLoaded) {
    instance.addResourceBundle('uz', 'translation', pageMessagesLoaded, true, false);
    return Promise.resolve();
  }
  return import('./uz-pages')
    .then((m) => {
      pageMessagesLoaded = m.uzPages;
      instance.addResourceBundle('uz', 'translation', m.uzPages, true, false);
    })
    .catch(() => {
      // Offline va chunk keshda yo'q — sahifa chunki ham yuklanmaydi, xato o'sha yerda ko'rinadi.
    });
}

/** `lazyPage` sahifani ko'rsatishdan oldin kutadi — matnlar kalit ko'rinishida chiqmasin. */
export function pageMessagesReady(): Promise<void> {
  return pageMessages;
}

/** Til resurslari yuklanmagan bo'lsa — yuklaydi (uz har doim tayyor). */
export async function loadLocale(instance: i18n, locale: Locale): Promise<void> {
  if (locale === 'uz' || instance.hasResourceBundle(locale, 'translation')) return;
  const messages = await loaders[locale]();
  instance.addResourceBundle(locale, 'translation', messages, true, true);
}

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && (LOCALES as readonly string[]).includes(v);
}

export function storedLocale(): Locale {
  try {
    const v = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(v)) return v;
  } catch {
    // Safari private rejimi
  }
  return DEFAULT_LOCALE;
}

/** `<html lang>` — ekran o'quvchilar va hyphenation uchun. */
function applyHtmlLang(locale: Locale) {
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}

/**
 * i18next ni ishga tushiradi (sinxron, uz bilan). Boshqa til tanlangan bo'lsa — uning resurslari
 * fonda yuklanadi va til almashadi (shu orada uz ko'rinadi — fallback).
 */
export function initI18n(locale: Locale = storedLocale()): i18n {
  const instance = i18next.createInstance();
  void instance.use(initReactI18next).init({
    resources: { uz: { translation: uzCore } },
    lng: DEFAULT_LOCALE,
    fallbackLng: DEFAULT_LOCALE,
    interpolation: { escapeValue: false },
    initAsync: false,
    returnNull: false,
  });
  applyHtmlLang(locale);
  pageMessages = attachPageMessages(instance);
  instance.on('languageChanged', (lng) => {
    if (isLocale(lng)) applyHtmlLang(lng);
  });
  if (locale !== DEFAULT_LOCALE) {
    void loadLocale(instance, locale)
      .then(() => instance.changeLanguage(locale))
      .catch(() => {
        // Tarmoq yo'q va chunk keshda emas — uz da qoladi.
      });
  }
  return instance;
}

export async function setLocale(instance: i18n, locale: Locale): Promise<void> {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // e'tiborsiz
  }
  await loadLocale(instance, locale);
  await instance.changeLanguage(locale);
}

export type { Messages };

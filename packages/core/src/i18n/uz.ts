/** O'zbek (lotin) — asosiy til. Boshqa tillar shu kalitlarga mos bo'lishi shart (TS tekshiradi). */
import { uzCore } from './uz-core';
import { uzPages } from './uz-pages';

export const uz = { ...uzCore, ...uzPages } as const;

type Widen<T> = { readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };
export type Messages = Widen<typeof uz>;

/**
 * Miqdor: blok + dona (mijoz qarori, SAVOLLAR #128). Magazin istalgan sonda dona olishi
 * mumkin: qator = `qtyPacks` butun blok + `qtyLoose` dona (0 … packSize−1). Qoldiq (`stock`)
 * donada saqlanadi. Dona narxi avtomatik: blok narxi ÷ blokdagi dona (yaxlitlangan).
 */
import { unitPrice } from './catalog';

/** Qatordagi jami dona. */
export function totalUnits(qtyPacks: number, qtyLoose: number, packSize: number): number {
  return qtyPacks * packSize + qtyLoose;
}

/** Jami donani blok + dona ga ajratadi (packSize ≤ 1 bo'lsa — hammasi blok). */
export function splitUnits(units: number, packSize: number): { packs: number; loose: number } {
  if (packSize <= 1) return { packs: units, loose: 0 };
  const packs = Math.floor(units / packSize);
  return { packs, loose: units - packs * packSize };
}

/** Qator summasi: butun bloklar blok narxida + ortiqcha dona dona narxida. */
export function lineTotalOf(
  qtyPacks: number,
  qtyLoose: number,
  packPrice: number,
  packSize: number,
): number {
  return qtyPacks * packPrice + qtyLoose * unitPrice(packPrice, packSize);
}

export interface QtyWords {
  pack: string;
  piece: string;
}

export const QTY_WORDS_UZ: QtyWords = { pack: 'blok', piece: 'dona' };

/** "2 blok + 6 dona", "3 blok", "5 dona". */
export function formatQty(
  qtyPacks: number,
  qtyLoose: number,
  words: QtyWords = QTY_WORDS_UZ,
): string {
  const parts: string[] = [];
  if (qtyPacks > 0 || qtyLoose === 0) parts.push(`${String(qtyPacks)} ${words.pack}`);
  if (qtyLoose > 0) parts.push(`${String(qtyLoose)} ${words.piece}`);
  return parts.join(' + ');
}

/** Qoldiq (donada) → "12 blok + 4 dona". */
export function formatUnits(units: number, packSize: number, words: QtyWords = QTY_WORDS_UZ) {
  const sign = units < 0 ? '−' : '';
  const { packs, loose } = splitUnits(Math.abs(units), packSize);
  return sign + formatQty(packs, loose, words);
}

import { lazy } from 'react';

/**
 * Ikki bosqichli yuklash: asosiy bo'lakka faqat shu kichik modul yoziladi (sahifaning
 * ko'p bog'liqliklari ro'yxati — "modulepreload" — boshlang'ich JS hajmini oshirmasin).
 */
const Page = lazy(() => import('./KonkursPage').then((m) => ({ default: m.KonkursPage })));

export function KonkursPage() {
  return <Page />;
}

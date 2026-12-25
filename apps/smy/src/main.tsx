import '@smy/ui/styles.css';
import { SmyApp, checkForUpdatesHourly, createSmyApp, showUpdateReady } from '@smy/core';
import { initDesign, initTheme } from '@smy/ui';
import { StrictMode, startTransition } from 'react';
import { createRoot } from 'react-dom/client';
import { definition } from './definition';

initTheme();
initDesign();
const ctx = createSmyApp(definition, import.meta.env.BASE_URL);

// Service worker (docs/08 §5): yangi versiya — "Yangilash" toast, avtomatik qayta yuklash yo'q.
// `load` dan keyin, alohida chunk — workbox-window boshlang'ich JS'ga kirmaydi (docs/15 §C).
window.addEventListener(
  'load',
  () => {
    void import('virtual:pwa-register').then(({ registerSW }) => {
      const updateSW = registerSW({
        onNeedRefresh() {
          showUpdateReady(ctx.i18n.t, () => {
            void updateSW(true);
          });
        },
        onRegisteredSW(_url, reg) {
          checkForUpdatesHourly(reg);
        },
      });
    });
  },
  { once: true },
);

const root = document.getElementById('root');
if (!root) throw new Error('#root topilmadi');

// Transition — birinchi chizish bo'laklarga bo'linadi (uzun vazifa yo'q, docs/15 §C).
const appRoot = createRoot(root);
startTransition(() => {
  appRoot.render(
    <StrictMode>
      <SmyApp ctx={ctx} />
    </StrictMode>,
  );
});

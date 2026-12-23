import { lazy, Suspense } from 'react';
import type { toast as sonnerToast } from 'sonner';

/**
 * Bildirishnoma (Sonner): telefonda pastda, kompyuterda yuqori o'ngda.
 * Ishlatish: `toast.success("Buyurtma yuborildi")`.
 *
 * Sonner (~10 KB gzip) boshlang'ich bundle'da emas (docs/15 §C): Toaster ilova ochilgach
 * fonda yuklanadi, `toast.*` chaqiruvlari u tayyor bo'lguncha navbatda turadi.
 */
type SonnerToast = typeof sonnerToast;

let readyResolve: () => void = () => undefined;
const ready = new Promise<void>((resolve) => {
  readyResolve = resolve;
});
const markReady = () => {
  readyResolve();
};

const loadToaster = () => import('./ToasterImpl');
const sonner = () => Promise.all([import('sonner'), ready]).then(([m]) => m.toast);

const LazyToaster = lazy(() =>
  loadToaster().then((m) => ({
    default: function Toaster() {
      return <m.ToasterImpl onReady={markReady} />;
    },
  })),
);

export function Toaster() {
  return (
    <Suspense fallback={null}>
      <LazyToaster />
    </Suspense>
  );
}

function deferred<K extends 'success' | 'error' | 'info' | 'warning' | 'message' | 'loading'>(
  kind: K,
) {
  return (...args: Parameters<SonnerToast[K]>): void => {
    void sonner().then((t) => {
      (t[kind] as (...a: Parameters<SonnerToast[K]>) => unknown)(...args);
    });
  };
}

export const toast = Object.assign(
  (...args: Parameters<SonnerToast>): void => {
    void sonner().then((t) => {
      t(...args);
    });
  },
  {
    success: deferred('success'),
    error: deferred('error'),
    info: deferred('info'),
    warning: deferred('warning'),
    message: deferred('message'),
    loading: deferred('loading'),
    dismiss: (id?: string | number): void => {
      void sonner().then((t) => {
        t.dismiss(id);
      });
    },
  },
);

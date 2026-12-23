import { useSyncExternalStore } from 'react';

/**
 * Tanlangan loyiha (masalan `barff`) — barcha boshqaruv so'rovlari shu loyihaga
 * (`/vendor/p/<loyiha>/...`). Qurilmada saqlanadi.
 */
const STORAGE_KEY = 'smy.project';
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

let current: string | null = read();

export function currentProject(): string | null {
  return current;
}

export function setCurrentProject(slug: string | null) {
  if (slug === current) return;
  current = slug;
  try {
    if (slug) localStorage.setItem(STORAGE_KEY, slug);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Saqlab bo'lmasa — faqat shu sessiya uchun.
  }
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCurrentProject(): string | null {
  return useSyncExternalStore(subscribe, currentProject, currentProject);
}

/** `/vendor/subscription` → `/vendor/p/barff/subscription` (loyiha tanlanmagan — `-`, server 404). */
export function projectPath(path: string): string {
  const rest = path.replace(/^\/vendor/, '');
  return `/vendor/p/${encodeURIComponent(current ?? '-')}${rest}`;
}

/** Sahifa mazmuni kaliti (core `useContentKey`): loyiha almashsa sahifa qayta quriladi. */
export function useProjectContentKey(): string {
  return useCurrentProject() ?? '';
}

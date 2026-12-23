import type { AppInfo } from '@smy/shared';
import { createContext, use, useSyncExternalStore, type ReactNode } from 'react';
import type { AuthSession, AuthState } from './session';

interface CoreContextValue {
  session: AuthSession;
  app: AppInfo;
}

const CoreContext = createContext<CoreContextValue | null>(null);

export function CoreProvider({
  session,
  app,
  children,
}: CoreContextValue & { children: ReactNode }) {
  return <CoreContext value={{ session, app }}>{children}</CoreContext>;
}

function useCore(): CoreContextValue {
  const ctx = use(CoreContext);
  if (!ctx) throw new Error('CoreProvider');
  return ctx;
}

export function useSession(): AuthSession {
  return useCore().session;
}

/** Joriy ilova (nom, yo'l, rollar). */
export function useAppInfo(): AppInfo {
  return useCore().app;
}

/** Sessiya holati — o'zgarganda qayta chiziladi. */
export function useAuth(): AuthState & { session: AuthSession } {
  const session = useSession();
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  return { ...state, session };
}

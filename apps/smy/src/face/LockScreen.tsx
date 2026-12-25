import { useSession } from '@smy/core';
import { lockStore } from './lock';
import { UnlockScreen } from './UnlockScreen';

/**
 * B99/S5: ilova ochilganda qulf — PIN-kod yoki Face ID. Face ID'da server passkey'ni tekshirib
 * yangi sessiya beradi; PIN — shu qurilmadagi qulf (sessiya o'zgarmaydi). "Parol bilan kirish" —
 * chiqish va login oynasi.
 */
export function LockScreen() {
  const session = useSession();
  return (
    <UnlockScreen
      mode="lock"
      onGranted={(res) => {
        if (res) session.apply(res);
        lockStore.unlock();
      }}
      onPassword={() => {
        void session.logout().finally(() => {
          lockStore.unlock();
        });
      }}
    />
  );
}

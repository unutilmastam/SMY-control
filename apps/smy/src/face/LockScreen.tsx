import { useSession } from '@smy/core';
import { useTranslation } from 'react-i18next';
import { lockStore } from './lock';
import { SecureAccess } from './SecureAccess';

/**
 * B99: ilova ochilganda Face ID qulfi. Tasdiqlansa — yangi sessiya (server passkey'ni tekshiradi)
 * va qulf ochiladi; "Login va parol bilan" — chiqish va SMY kirish oynasi.
 */
export function LockScreen() {
  const { t } = useTranslation();
  const session = useSession();
  return (
    <SecureAccess
      title={t('smy.ui.con.locked')}
      subtitle={t('smy.ui.con.lockHint')}
      onGranted={(res) => {
        session.apply(res);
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

import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  Skeleton,
  Switch,
  toast,
} from '@smy/ui';
import { CloudDownload, FolderCheck, FolderOpen, HardDrive, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSession } from '../auth/context';
import { folderInfo, forgetFolder, grantFolder, pickFolder, type FolderStatus } from './folder';
import { docsAutoEnabled, setDocsAuto } from './prefs';
import { isSyncing, onArchiveChange, startDocArchive, syncNow } from './runner';
import { clearArchive, getState, type ArchiveState } from './store';

const timeFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * B63: "Hujjatlarni qurilmada saqlash" — avtomatik (brauzer xotirasi) + ixtiyoriy papka.
 * Sozlamalar sahifasidagi oynada, lazy yuklanadi.
 */
export function DocArchivePanel({ onAutoChange }: { onAutoChange?: (on: boolean) => void }) {
  const { t } = useTranslation();
  const session = useSession();
  const [auto, setAuto] = useState(docsAutoEnabled);
  const [state, setStateView] = useState<ArchiveState | null>(null);
  const [folder, setFolder] = useState<{ status: FolderStatus; name: string | null } | null>(null);
  const [syncing, setSyncing] = useState(isSyncing);
  const [clearOpen, setClearOpen] = useState(false);

  const reload = useCallback(
    () =>
      Promise.all([getState(), folderInfo()]).then(([st, f]) => {
        setStateView(st);
        setFolder(f);
        setSyncing(isSyncing());
      }),
    [],
  );

  useEffect(() => {
    let alive = true;
    const load = () => {
      void Promise.all([getState(), folderInfo()]).then(([st, f]) => {
        if (!alive) return;
        setStateView(st);
        setFolder(f);
        setSyncing(isSyncing());
      });
    };
    load();
    const off = onArchiveChange(load);
    return () => {
      alive = false;
      off();
    };
  }, []);

  const sync = async () => {
    setSyncing(true);
    await syncNow(session);
    await reload();
  };

  const toggle = (on: boolean) => {
    setDocsAuto(on);
    setAuto(on);
    onAutoChange?.(on);
    if (on) startDocArchive(session);
  };

  const choose = async () => {
    if (await pickFolder()) {
      toast.success(t('archive.folderPicked'));
      await reload();
      void sync();
    }
  };

  const grant = async () => {
    if (await grantFolder()) void sync();
    await reload();
  };

  let status;
  if (!state) {
    status = (
      <div className="flex flex-col gap-2 p-4" aria-busy>
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    );
  } else if (state.error && !syncing) {
    status = (
      <ErrorState
        description={t(state.error === 'network' ? 'archive.errorNetwork' : 'archive.errorFailed')}
        onRetry={() => void sync()}
        retryLabel={t('archive.syncNow')}
      />
    );
  } else if (state.orders === 0 && !syncing) {
    status = (
      <EmptyState
        icon={<CloudDownload aria-hidden />}
        title={t('archive.empty')}
        action={
          <Button
            variant="secondary"
            iconLeft={<RefreshCw aria-hidden />}
            onClick={() => void sync()}
          >
            {t('archive.syncNow')}
          </Button>
        }
      />
    );
  } else {
    status = (
      <ListRow
        icon={<HardDrive />}
        iconTone="info"
        title={t('archive.stats', { orders: state.orders, files: state.files })}
        subtitle={
          syncing
            ? t('archive.syncing')
            : state.lastSync
              ? t('archive.last', { time: timeFmt.format(state.lastSync) })
              : undefined
        }
        trailing={
          <Button
            size="sm"
            variant="ghost"
            loading={syncing}
            iconLeft={<RefreshCw aria-hidden />}
            onClick={() => void sync()}
          >
            {t('archive.syncNow')}
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-2">{t('archive.text')}</p>

      <ListGroup>
        <ListRow
          icon={<CloudDownload />}
          iconTone="primary"
          title={t('archive.auto')}
          subtitle={t('archive.autoHint')}
          trailing={
            <Switch aria-label={t('archive.auto')} checked={auto} onCheckedChange={toggle} />
          }
        />
      </ListGroup>

      <ListGroup title={t('archive.statusTitle')}>{status}</ListGroup>

      <ListGroup title={t('archive.folderTitle')} footer={t('archive.folderText')}>
        {folder === null ? (
          <div className="p-4">
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : folder.status === 'unsupported' ? (
          <ListRow icon={<FolderOpen />} title={t('archive.folderUnsupported')} />
        ) : folder.status === 'none' ? (
          <ListRow
            icon={<FolderOpen />}
            title={t('archive.folderNone')}
            trailing={
              <Button size="sm" onClick={() => void choose()}>
                {t('archive.folderPick')}
              </Button>
            }
          />
        ) : (
          <>
            <ListRow
              icon={folder.status === 'granted' ? <FolderCheck /> : <FolderOpen />}
              iconTone={folder.status === 'granted' ? 'primary' : 'warning'}
              title={
                folder.status === 'granted'
                  ? t('archive.folderOk', { name: folder.name ?? '' })
                  : t('archive.folderPrompt')
              }
              trailing={
                folder.status === 'prompt' ? (
                  <Button size="sm" onClick={() => void grant()}>
                    {t('archive.folderGrant')}
                  </Button>
                ) : undefined
              }
            />
            <div className="flex flex-wrap gap-2 p-3">
              <Button size="sm" variant="secondary" onClick={() => void choose()}>
                {t('archive.folderChange')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void forgetFolder().then(reload)}>
                {t('archive.folderForget')}
              </Button>
            </div>
          </>
        )}
      </ListGroup>

      <Button
        variant="ghost"
        className="self-start text-danger"
        iconLeft={<Trash2 aria-hidden />}
        onClick={() => {
          setClearOpen(true);
        }}
      >
        {t('archive.clear')}
      </Button>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={t('archive.clearConfirm')}
        description={t('archive.clearText')}
        confirmLabel={t('archive.clear')}
        cancelLabel={t('common.cancel')}
        tone="danger"
        onConfirm={async () => {
          await clearArchive();
          toast.success(t('archive.cleared'));
          await reload();
        }}
      />
    </div>
  );
}

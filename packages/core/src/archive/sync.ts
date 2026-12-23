import { docManifestSchema, type DocManifest } from '@smy/shared';
import { ApiRequestError } from '../api/errors';
import type { AuthSession } from '../auth/session';
import {
  apiPath,
  archiveHas,
  archivePut,
  getOrderMeta,
  clearArchive,
  EMPTY_STATE,
  getState,
  putOrderMeta,
  setState,
  type ArchiveState,
} from './store';

/**
 * B63: serverdagi hujjatlarni qurilmaga tortish. Manifest kursor bilan sahifalanadi;
 * fayl kalitlari o'zgarmas (bir marta yuklanadi), nakladnoy — buyurtma o'zgarsa qayta.
 */
const MAX_PAGES = 50;

/** Bu faylni olishga ruxsat yo'q / yo'q — o'tkazib yuboriladi (sinxron to'xtamaydi). */
function skippable(e: unknown): boolean {
  return e instanceof ApiRequestError && !e.isNetwork && e.status >= 400 && e.status < 500;
}

async function fetchTo(session: AuthSession, path: string, signal?: AbortSignal) {
  try {
    const blob = await session.download(path, signal);
    return (await archivePut(path, blob)) ? 1 : 0;
  } catch (e) {
    if (skippable(e)) return 0;
    throw e;
  }
}

export async function syncDocuments(
  session: AuthSession,
  signal?: AbortSignal,
): Promise<ArchiveState> {
  let state = await getState();
  let { files, orders } = state;
  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      if (signal?.aborted) break;
      const q = new URLSearchParams();
      if (state.cursor) {
        q.set('since', state.cursor.since);
        q.set('after', state.cursor.after);
      }
      const qs = q.toString();
      const m: DocManifest = await session.request(
        `/documents/manifest${qs ? `?${qs}` : ''}`,
        docManifestSchema,
        signal ? { signal } : {},
      );
      // B93: admin "Hammasini tozalash" qilgan — eski chek/nakladnoylar qurilmada qolmaydi.
      if (m.resetAt && m.resetAt !== (state.resetAt ?? null)) {
        await clearArchive();
        state = await setState({ ...EMPTY_STATE, owner: state.owner, resetAt: m.resetAt });
        files = 0;
        orders = 0;
        page = -1;
        continue;
      }
      for (const item of m.items) {
        if (signal?.aborted) break;
        const prev = await getOrderMeta(item.orderId);
        const changed = prev?.item.updatedAt !== item.updatedAt;
        if (item.invoicePath && (changed || !(await archiveHas(item.invoicePath)))) {
          files += await fetchTo(session, item.invoicePath, signal);
        }
        for (const f of item.files) {
          const key = apiPath(f.url);
          if (!(await archiveHas(key))) files += await fetchTo(session, key, signal);
        }
        if (!prev) orders++;
        await putOrderMeta({ item, folderGen: prev && !changed ? prev.folderGen : null });
      }
      const last = m.items.at(-1);
      state = await setState({
        cursor: last ? { since: last.updatedAt, after: last.orderId } : state.cursor,
        files,
        orders,
        error: null,
        lastSync: Date.now(),
      });
      if (!m.next) break;
    }
  } catch (e) {
    await setState({
      files,
      orders,
      error: e instanceof ApiRequestError && e.isNetwork ? 'network' : 'failed',
    });
    throw e;
  }
  return state;
}

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiRequestError } from '../api/errors';
import { resetOfflineDbForTests } from './idb';
import {
  flushOutbox,
  outboxAdd,
  outboxClearForTests,
  outboxList,
  outboxRetry,
  type NewOutboxEntry,
  type OutboxEntry,
} from './outbox';

const entry = (over: Partial<NewOutboxEntry>): NewOutboxEntry => ({
  id: 'X',
  kind: 'order',
  userId: 'u1',
  body: {},
  label: 'Mehrob',
  amount: 100,
  dependsOn: null,
  ...over,
});

describe('outbox (yuborilmaganlar)', () => {
  beforeEach(async () => {
    resetOfflineDbForTests();
    await outboxClearForTests();
  });

  it('magazin oldin, keyin unga bog‘liq buyurtma; muvaffaqiyatlilar o‘chadi', async () => {
    await outboxAdd(entry({ id: 'O1', dependsOn: 'S1' }), 1);
    await outboxAdd(entry({ id: 'S1', kind: 'shop' }), 2);
    await outboxAdd(entry({ id: 'O2', userId: 'u2' }), 3);
    const order: string[] = [];
    const r = await flushOutbox('u1', (e) => {
      order.push(e.id);
      return Promise.resolve();
    });
    expect(order).toEqual(['S1', 'O1']);
    expect(r.sent).toHaveLength(2);
    expect(await outboxList('u1')).toEqual([]);
    // Boshqa foydalanuvchiniki tegilmaydi.
    expect((await outboxList('u2')).map((e) => e.id)).toEqual(['O2']);
  });

  it('internet yo‘q — to‘xtaydi va qoladi; 4xx — failed, magaziniga bog‘liq buyurtma kutadi', async () => {
    await outboxAdd(entry({ id: 'S1', kind: 'shop' }), 1);
    await outboxAdd(entry({ id: 'O1', dependsOn: 'S1' }), 2);
    await outboxAdd(entry({ id: 'O2' }), 3);

    const off = await flushOutbox('u1', () => Promise.reject(ApiRequestError.network()));
    expect(off.offline).toBe(true);
    expect((await outboxList('u1')).map((e) => e.state)).toEqual(['pending', 'pending', 'pending']);

    const sent: string[] = [];
    const r = await flushOutbox('u1', (e: OutboxEntry) => {
      if (e.kind === 'shop') {
        return Promise.reject(new ApiRequestError(422, 'VALIDATION', 'Telefon noto‘g‘ri'));
      }
      sent.push(e.id);
      return Promise.resolve();
    });
    expect(r.failed.map((e) => e.id)).toEqual(['S1']);
    expect(sent).toEqual(['O2']);
    const left = await outboxList('u1');
    expect(left.map((e) => [e.id, e.state])).toEqual([
      ['S1', 'failed'],
      ['O1', 'pending'],
    ]);
    expect(left[0]?.error?.message).toBe('Telefon noto‘g‘ri');

    await outboxRetry('S1');
    await flushOutbox('u1', () => Promise.resolve());
    expect(await outboxList('u1')).toEqual([]);
  });
});

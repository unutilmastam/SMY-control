import { describe, expect, it } from 'vitest';
import { chatSendSchema, dmPeerId, dmThreadKey, parseChatThread } from './chat';

const A = '01J00000000000000000000000';
const B = '01J00000000000000000000001';

describe('chat thread keys', () => {
  it('parses all / role / dm', () => {
    expect(parseChatThread('all')).toEqual({ kind: 'all' });
    expect(parseChatThread('role:COURIER')).toEqual({ kind: 'role', role: 'COURIER' });
    expect(parseChatThread(dmThreadKey(B, A))).toEqual({ kind: 'user', a: A, b: B });
  });
  it('rejects bad keys', () => {
    expect(parseChatThread('role:VENDOR')).toBeNull();
    expect(parseChatThread(`dm:${B}:${A}`)).toBeNull();
    expect(parseChatThread(`dm:${A}:${A}`)).toBeNull();
    expect(parseChatThread('x')).toBeNull();
  });
  it('dm key is order independent and peer resolves', () => {
    expect(dmThreadKey(A, B)).toBe(dmThreadKey(B, A));
    expect(dmPeerId(dmThreadKey(A, B), A)).toBe(B);
    expect(dmPeerId(dmThreadKey(A, B), 'zzz')).toBeNull();
  });
  it('trims body', () => {
    expect(chatSendSchema.parse({ thread: 'all', body: '  salom ' }).body).toBe('salom');
    expect(chatSendSchema.safeParse({ thread: 'all', body: '   ' }).success).toBe(false);
  });
});

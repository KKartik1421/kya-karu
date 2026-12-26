import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function storage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), dump: () => [...m.values()].join() };
}

describe('app lock (ADR 0064)', () => {
  let local: ReturnType<typeof storage>;
  let session: ReturnType<typeof storage>;
  let lock: typeof import('./app-lock');
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-26T10:00:00Z'));
    local = storage();
    session = storage();
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', session);
    lock = await import('./app-lock');
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const isOpen = () => Number(session.getItem('kk:unlocked') ?? 0) > 0;

  it('opens with the right PIN only, and never stores the PIN or the code', async () => {
    await lock.saveLock('pin', '482913', 'ABCD-EFGH-JKMN');
    expect(isOpen()).toBe(true);
    expect(local.dump()).not.toMatch(/482913|ABCD/);
    lock.lockNow();
    expect(await lock.tryUnlock('482914')).toBe('wrong');
    expect(isOpen()).toBe(false);
    expect(await lock.tryUnlock('482913')).toBe('ok');
    expect(isOpen()).toBe(true);
  });

  it('makes you wait after five wrong tries, even with the right PIN, for the rescue code too', async () => {
    await lock.saveLock('pin', '482913', 'ABCD-EFGH-JKMN');
    lock.lockNow();
    for (let i = 0; i < 4; i++) expect(await lock.tryUnlock('000001')).toBe('wrong');
    expect(await lock.tryUnlock('000001', 'rescue')).toBe('wait');
    expect(await lock.tryUnlock('482913')).toBe('wait');
    vi.setSystemTime(Date.now() + 31_000);
    expect(await lock.tryUnlock('482913')).toBe('ok');
    expect(lock.waitSeconds()).toBe(0);
  });

  it('takes the rescue code however it is typed', async () => {
    await lock.saveLock('password', 'hostel-room-12', 'ABCD-EFGH-JKMN');
    lock.lockNow();
    expect(await lock.tryUnlock('abcd efgh jkmn', 'rescue')).toBe('ok');
  });

  it('using the app keeps it open, but a click after the idle time does not reopen it', async () => {
    await lock.saveLock('pin', '482913', 'ABCD-EFGH-JKMN');
    const first = session.getItem('kk:unlocked');
    vi.setSystemTime(Date.now() + 10 * 60_000);
    lock.touchLock();
    const second = session.getItem('kk:unlocked');
    expect(Number(second)).toBeGreaterThan(Number(first));
    vi.setSystemTime(Date.now() + lock.IDLE_MS + 1);
    lock.touchLock();
    expect(session.getItem('kk:unlocked')).toBe(second);
  });

  it('refuses obvious PINs and makes readable rescue codes', () => {
    for (const p of ['000000', '123456', '654321']) expect(lock.isWeakPin(p)).toBe(true);
    expect(lock.isWeakPin('482913')).toBe(false);
    expect(lock.newRescueCode()).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });
});

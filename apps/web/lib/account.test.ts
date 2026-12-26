import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// A tiny browser stand-in: the tests run in Node.
const mem = new Map<string, string>();
const storage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
};
(globalThis as unknown as { window: unknown }).window = { localStorage: storage, addEventListener: () => {} };
(globalThis as unknown as { localStorage: unknown }).localStorage = storage;

let acc: typeof import('./account');

// A fresh module and empty storage for every test.
beforeEach(async () => {
  mem.clear();
  vi.resetModules();
  acc = await import('./account');
});

describe('device accounts (ADR 0053)', () => {
  it('checks emails', () => {
    expect(acc.isValidEmail('kartik@college.ac.in')).toBe(true);
    expect(acc.isValidEmail('  Me@Gmail.COM ')).toBe(true);
    expect(acc.isValidEmail('kartik')).toBe(false);
    expect(acc.isValidEmail('a@b')).toBe(false);
  });

  it("moves the guest's plan into the first new account", () => {
    storage.setItem('kyakaru:v1', '{"plan":"guest"}');
    storage.setItem('kyakaru:aikey', '{"k":1}');
    const r = acc.signIn('Riya@Example.com');
    expect(r.isNew).toBe(true);
    expect(r.movedGuestData).toBe(true);
    expect(r.account.email).toBe('riya@example.com');
    expect(storage.getItem(`kyakaru:v1:${r.account.id}`)).toBe('{"plan":"guest"}');
    expect(storage.getItem(`kyakaru:aikey:${r.account.id}`)).toBe('{"k":1}');
    expect(storage.getItem('kyakaru:v1')).toBeNull();
    expect(acc.scopedKey('kyakaru:v1')).toBe(`kyakaru:v1:${r.account.id}`);
  });

  it('keeps each account to its own plan and logs back in to the same one', () => {
    const riya = acc.signIn('riya@example.com').account;
    storage.setItem(acc.scopedKey('kyakaru:v1'), '"riya"');
    acc.signOut();
    expect(acc.scopedKey('kyakaru:v1')).toBe('kyakaru:v1');

    const aman = acc.signIn('aman@example.com');
    expect(aman.isNew).toBe(true);
    expect(aman.movedGuestData).toBe(false);
    expect(storage.getItem(acc.scopedKey('kyakaru:v1'))).toBeNull();

    const back = acc.signIn('RIYA@example.com ');
    expect(back.isNew).toBe(false);
    expect(back.account.id).toBe(riya.id);
    expect(storage.getItem(acc.scopedKey('kyakaru:v1'))).toBe('"riya"');
    expect(acc.deviceAccounts()).toHaveLength(2);
  });

  it('never moves guest data into an account that already exists', () => {
    acc.signIn('riya@example.com');
    acc.signOut();
    storage.setItem('kyakaru:v1', '"guest"');
    const r = acc.signIn('riya@example.com');
    expect(r.movedGuestData).toBe(false);
    expect(storage.getItem('kyakaru:v1')).toBe('"guest"');
  });

  it('switching only asks for the other account: it never opens it', () => {
    acc.signIn('rahul@example.com');
    acc.signOut();
    const aman = acc.signIn('aman@example.com').account;
    acc.askSwitch(' Rahul@Example.com');
    expect(acc.switchAsked()).toBe('rahul@example.com');
    expect(acc.currentAccount()?.id).toBe(aman.id);
    expect([...mem.values()].join()).not.toContain('switch');
    acc.clearSwitch();
    expect(acc.switchAsked()).toBeNull();
  });

  it('only the login page may sign in (it checks the password and the code first)', () => {
    const root = join(import.meta.dirname, '..');
    const callers = ['app', 'components', 'lib'].flatMap((dir) =>
      readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.test.ts'))
        .filter((f) => /(?<!function )\bsignIn\b(?=\(|,| })/.test(readFileSync(join(root, dir, f), 'utf8')))
        .map((f) => `${dir}/${f.replaceAll('\\', '/')}`),
    );
    expect(callers).toEqual(['components/login/login-stage.tsx']);
  });

  it('refuses a bad email', () => {
    expect(() => acc.signIn('nope')).toThrow();
    expect(acc.currentAccount()).toBeNull();
  });

  it('keeps a password hash with the account, and a new one replaces it (ADR 0055)', async () => {
    const { hashPassword, checkPassword } = await import('./password');
    const first = await hashPassword('hostel-life-123');
    acc.signIn('riya@example.com', { password: first });
    expect(acc.accountFor(' RIYA@example.com')?.password).toEqual(first);
    expect(await checkPassword('hostel-life-123', first)).toBe(true);
    expect(await checkPassword('hostel-life-124', first)).toBe(false);
    expect(JSON.stringify(acc.accountFor('riya@example.com'))).not.toContain('hostel-life');
    acc.signOut();
    acc.signIn('riya@example.com');
    expect(acc.accountFor('riya@example.com')?.password).toEqual(first);
    const second = await hashPassword('new-password-9');
    acc.signIn('riya@example.com', { password: second });
    expect(acc.accountFor('riya@example.com')?.password).toEqual(second);
    expect(acc.accountFor('aman@example.com')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { checkEmail, type Resolver } from './check-email';
import { suggestEmail } from './email-typo';

const err = (code: string) => Object.assign(new Error(code), { code });
const fake = (mx: Record<string, string[] | 'none' | 'fail'>): Resolver => ({
  resolveMx: async (d) => {
    const v = mx[d];
    if (v === 'fail') throw err('ECONNREFUSED');
    if (!v || v === 'none') throw err('ENOTFOUND');
    return v.map((exchange, priority) => ({ exchange, priority }));
  },
});

describe('is this a real email? (before a code is sent)', () => {
  const r = fake({ 'gmail.com': ['gmail-smtp-in.l.google.com'], 'iitd.ac.in': ['mail.iitd.ac.in'], 'example.com': ['.'], 'gmial.com': 'none', 'flaky.in': 'fail' });
  it('passes a domain with a mail server', async () => {
    expect(await checkEmail('riya@gmail.com', r)).toEqual({ ok: true });
    expect(await checkEmail('riya@iitd.ac.in', r)).toEqual({ ok: true });
  });
  it('stops bad shapes, throwaway inboxes and domains that take no mail', async () => {
    expect(await checkEmail('riya@gmail', r)).toMatchObject({ ok: false, reason: 'shape' });
    expect(await checkEmail('x@mailinator.com', r)).toMatchObject({ ok: false, reason: 'disposable' });
    expect(await checkEmail('riya@example.com', r)).toMatchObject({ ok: false, reason: 'no-mail' });
    expect(await checkEmail('riya@gmial.com', r)).toEqual({ ok: false, reason: 'no-mail', suggestion: 'riya@gmail.com' });
  });
  it('never blocks login when DNS itself fails', async () => {
    expect(await checkEmail('riya@flaky.in', r)).toEqual({ ok: true });
  });
  it('suggests the usual typo fixes', () => {
    expect(suggestEmail('a@gmial.com')).toBe('a@gmail.com');
    expect(suggestEmail('a@yaho.com')).toBe('a@yahoo.com');
    expect(suggestEmail('a@hotmial.com')).toBe('a@hotmail.com');
    expect(suggestEmail('a@gmail.com')).toBeNull();
    expect(suggestEmail('a@iitd.ac.in')).toBeNull();
  });
});

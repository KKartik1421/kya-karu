import { describe, expect, it } from 'vitest';
import { allowSend, checkOtp, CODE_TTL_MS, makeOtp } from './otp';

const SECRET = 's'.repeat(40);

describe('email login codes', () => {
  it('accepts the right code once, for the right email only', () => {
    const { code, token } = makeOtp('riya@example.com', SECRET, 1000);
    expect(code).toMatch(/^\d{6}$/);
    expect(checkOtp('aman@example.com', code, token, SECRET, 2000)).toBe('bad');
    expect(checkOtp('riya@example.com', code, token, 'x'.repeat(40), 2000)).toBe('wrong');
    expect(checkOtp('riya@example.com', code, token, SECRET, 2000)).toBe('ok');
    expect(checkOtp('riya@example.com', code, token, SECRET, 3000)).toBe('too-many');
  });

  it('expires and stops after five wrong tries', () => {
    const a = makeOtp('a@example.com', SECRET, 0);
    expect(checkOtp('a@example.com', a.code, a.token, SECRET, CODE_TTL_MS + 1)).toBe('expired');
    const b = makeOtp('b@example.com', SECRET, 0);
    const wrong = b.code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) expect(checkOtp('b@example.com', wrong, b.token, SECRET, 10)).toBe('wrong');
    expect(checkOtp('b@example.com', b.code, b.token, SECRET, 10)).toBe('too-many');
    expect(checkOtp('b@example.com', b.code, 'garbage', SECRET, 10)).toBe('bad');
  });

  it('limits sending: 30 s apart, 6 an hour per email', () => {
    expect(allowSend(['email:z@x.com'], 0).ok).toBe(true);
    expect(allowSend(['email:z@x.com'], 10_000)).toEqual({ ok: false, waitS: 20 });
    for (let i = 1; i < 6; i++) expect(allowSend(['email:z@x.com'], i * 31_000).ok).toBe(true);
    expect(allowSend(['email:z@x.com'], 7 * 31_000).ok).toBe(false);
  });
});

describe('password strength', () => {
  it('rates passwords', async () => {
    const { passwordStrength } = await import('../password');
    expect(passwordStrength('short')).toBe(0);
    expect(passwordStrength('abcdefgh')).toBe(1);
    expect(passwordStrength('abcdefg1')).toBe(2);
    expect(passwordStrength('Hostel-Life-2026')).toBe(3);
  });
});

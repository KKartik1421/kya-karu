import { describe, expect, it } from 'vitest';
import { memoryCounter } from './limits';
import { checkOtp, CODE_TTL_MS, makeOtp } from './otp';

const SECRET = 's'.repeat(40);

describe('email login codes', () => {
  it('accepts the right code once, for the right email only', async () => {
    const c = memoryCounter();
    const { code, token } = makeOtp('riya@example.com', SECRET, 1000);
    expect(code).toMatch(/^\d{6}$/);
    expect(await checkOtp('aman@example.com', code, token, SECRET, c, 2000)).toBe('bad');
    expect(await checkOtp('riya@example.com', code, token, 'x'.repeat(40), c, 2000)).toBe('wrong');
    expect(await checkOtp('riya@example.com', code, token, SECRET, c, 2000)).toBe('ok');
    expect(await checkOtp('riya@example.com', code, token, SECRET, c, 3000)).toBe('too-many');
  });

  it('expires and stops after five wrong tries', async () => {
    const c = memoryCounter();
    const a = makeOtp('a@example.com', SECRET, 0);
    expect(await checkOtp('a@example.com', a.code, a.token, SECRET, c, CODE_TTL_MS + 1)).toBe('expired');
    const b = makeOtp('b@example.com', SECRET, 0);
    const wrong = b.code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) expect(await checkOtp('b@example.com', wrong, b.token, SECRET, c, 10)).toBe('wrong');
    expect(await checkOtp('b@example.com', b.code, b.token, SECRET, c, 10)).toBe('too-many');
    expect(await checkOtp('b@example.com', b.code, 'garbage', SECRET, c, 10)).toBe('bad');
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

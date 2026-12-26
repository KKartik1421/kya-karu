/**
 * Email login codes (ADR 0055), server only. Stateless: the code itself is never stored. The server
 * hands the browser a signed ticket (email, expiry, nonce) whose signature also covers the code;
 * checking a code is re-signing with what the student typed. Wrong tries are counted per ticket.
 */
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { counter, type Counter } from './limits';

export const CODE_TTL_MS = 10 * 60_000;
export const MAX_TRIES = 5;

interface Ticket {
  readonly e: string;
  readonly x: number;
  readonly n: string;
}

const b64 = (s: string) => Buffer.from(s).toString('base64url');
const sign = (secret: string, payload: string, code: string) => createHmac('sha256', secret).update(`${payload}|${code}`).digest('base64url');

export function makeOtp(email: string, secret: string, now = Date.now()): { code: string; token: string; exp: number } {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const ticket: Ticket = { e: email, x: now + CODE_TTL_MS, n: randomBytes(9).toString('base64url') };
  const payload = b64(JSON.stringify(ticket));
  return { code, token: `${payload}.${sign(secret, payload, code)}`, exp: ticket.x };
}

export type OtpCheck = 'ok' | 'wrong' | 'expired' | 'too-many' | 'bad';

/** Tries and use are counted through lib/auth/limits.ts, shared by every copy of the server. */
export async function checkOtp(email: string, code: string, token: string, secret: string, c: Counter = counter(), now = Date.now()): Promise<OtpCheck> {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return 'bad';
  let t: Ticket;
  try {
    t = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Ticket;
  } catch {
    return 'bad';
  }
  if (!t || t.e !== email || typeof t.x !== 'number' || typeof t.n !== 'string' || !/^[\w-]{12}$/.test(t.n)) return 'bad';
  if (now > t.x) return 'expired';
  if ((await c.hit(`kk:otp:try:${t.n}`, CODE_TTL_MS / 1000)).n > MAX_TRIES) return 'too-many';
  const want = Buffer.from(sign(secret, payload, code.trim()));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return 'wrong';
  // One use only.
  return (await c.hit(`kk:otp:used:${t.n}`, CODE_TTL_MS / 1000)).n > 1 ? 'too-many' : 'ok';
}

let devSecret: string | null = null;
/** AUTH_SECRET in production; a per-run secret while developing. */
export function authSecret(): string | null {
  const s = process.env.AUTH_SECRET?.trim();
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === 'production') return null;
  return (devSecret ??= randomBytes(32).toString('base64url'));
}

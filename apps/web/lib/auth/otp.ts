/**
 * Email login codes (ADR 0055), server only. Stateless: the code itself is never stored. The server
 * hands the browser a signed ticket (email, expiry, nonce) whose signature also covers the code;
 * checking a code is re-signing with what the student typed. Wrong tries are counted per ticket.
 */
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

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

const tries = new Map<string, number>();

export function checkOtp(email: string, code: string, token: string, secret: string, now = Date.now()): OtpCheck {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return 'bad';
  let t: Ticket;
  try {
    t = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Ticket;
  } catch {
    return 'bad';
  }
  if (t.e !== email || typeof t.x !== 'number' || typeof t.n !== 'string') return 'bad';
  if (now > t.x) return 'expired';
  const used = tries.get(t.n) ?? 0;
  if (used >= MAX_TRIES) return 'too-many';
  const want = Buffer.from(sign(secret, payload, code.trim()));
  const got = Buffer.from(sig);
  if (want.length === got.length && timingSafeEqual(want, got)) {
    tries.set(t.n, MAX_TRIES); // one use only
    return 'ok';
  }
  tries.set(t.n, used + 1);
  if (tries.size > 10_000) tries.clear();
  return 'wrong';
}

/** Sending limits per email and per IP (in memory: fine for one server; the cloud keeps them at launch). */
const sends = new Map<string, number[]>();
export function allowSend(keys: readonly string[], now = Date.now()): { ok: true } | { ok: false; waitS: number } {
  for (const k of keys) {
    const list = (sends.get(k) ?? []).filter((t) => now - t < 60 * 60_000);
    const last = list.at(-1);
    if (last !== undefined && now - last < 30_000) return { ok: false, waitS: Math.ceil((30_000 - (now - last)) / 1000) };
    if (list.length >= (k.startsWith('ip:') ? 20 : 6)) return { ok: false, waitS: Math.ceil((60 * 60_000 - (now - list[0]!)) / 1000) };
  }
  for (const k of keys) sends.set(k, [...(sends.get(k) ?? []).filter((t) => now - t < 60 * 60_000), now]);
  return { ok: true };
}

let devSecret: string | null = null;
/** AUTH_SECRET in production; a per-run secret while developing. */
export function authSecret(): string | null {
  const s = process.env.AUTH_SECRET?.trim();
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === 'production') return null;
  return (devSecret ??= randomBytes(32).toString('base64url'));
}

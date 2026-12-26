/**
 * Limits on login emails and code tries (ADR 0060), KYA KARU's own AI key and bot links (ADR 0062), server only.
 *
 * Counts live in a small shared store (Upstash Redis over HTTPS) when it's set up, so every copy of
 * the server sees the same numbers; without it they live in this process, which is only right for a
 * single server. If the store can't be reached, this process counts instead: login keeps working.
 * Emails and addresses are stored only as keyed hashes, and every count deletes itself.
 */
import { createHmac } from 'node:crypto';

export interface Hit {
  /** How many times this key was hit in its window, this one included. */
  readonly n: number;
  /** Seconds until the window ends. */
  readonly ttlS: number;
}
export interface Counter {
  hit(key: string, windowS: number): Promise<Hit>;
}

const MAX_KEYS = 20_000;

export function memoryCounter(now: () => number = Date.now): Counter {
  const seen = new Map<string, { n: number; until: number }>();
  return {
    async hit(key, windowS) {
      const t = now();
      const old = seen.get(key);
      const c = old && old.until > t ? old : { n: 0, until: t + windowS * 1000 };
      c.n++;
      seen.set(key, c);
      if (seen.size > MAX_KEYS) {
        for (const [k, v] of seen) if (v.until <= t) seen.delete(k);
        // Still full (a flood): the oldest go first, never everything at once.
        for (const k of seen.keys()) {
          if (seen.size <= MAX_KEYS) break;
          seen.delete(k);
        }
      }
      return { n: c.n, ttlS: Math.max(1, Math.ceil((c.until - t) / 1000)) };
    },
  };
}

/** Upstash Redis REST API: one all-or-nothing call that starts the window, counts, and reads the time left. */
export function redisCounter(url: string, token: string, fallback: Counter): Counter {
  const endpoint = `${url.replace(/\/$/, '')}/multi-exec`;
  return {
    async hit(key, windowS) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          body: JSON.stringify([['SET', key, '0', 'EX', String(windowS), 'NX'], ['INCR', key], ['TTL', key]]),
          signal: AbortSignal.timeout(3000),
          cache: 'no-store',
        });
        const out = (await res.json()) as { result?: unknown }[];
        const n = Number(out?.[1]?.result);
        const ttl = Number(out?.[2]?.result);
        if (!res.ok || !Number.isInteger(n) || n < 1) throw new Error(`status ${res.status}`);
        return { n, ttlS: ttl > 0 ? ttl : windowS };
      } catch (e) {
        console.error('[limits] shared store failed, counting here instead:', (e as Error).message);
        return fallback.hit(key, windowS);
      }
    },
  };
}

const local = memoryCounter();
let warned = false;

/** The store this server uses. Vercel's Upstash integration names the settings KV_REST_API_*. */
export function counter(): Counter {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL)?.trim();
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN)?.trim();
  if (url && token) return redisCounter(url, token, local);
  if (process.env.VERCEL && !warned) {
    warned = true;
    console.warn('[limits] No shared store set (UPSTASH_REDIS_REST_URL / _TOKEN): login limits are not shared between server copies.');
  }
  return local;
}

// ---------------------------------------------------------------- who is asking

/** An IPv6 visitor owns a whole /64 and can change the rest at will, so the first half is their address. */
function networkOf(ip: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1]!;
  if (!ip.includes(':')) return ip;
  const [head = '', tail] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const full = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return `${full.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/**
 * The visitor's address, only from a header the visitor can't write. Vercel sets its own and drops
 * whatever was sent. On another host, CLIENT_IP_HEADER names the one its proxy sets; the last entry
 * is the one the proxy added. Otherwise null: a plain X-Forwarded-For can say anything.
 */
export function clientIp(headers: Headers): string | null {
  const name = process.env.VERCEL ? 'x-vercel-forwarded-for' : process.env.CLIENT_IP_HEADER?.trim();
  if (!name) return null;
  const ip = headers.get(name)?.split(',').at(-1)?.trim();
  return ip && /^[\da-f.:]{3,45}$/i.test(ip) ? networkOf(ip) : null;
}

// ---------------------------------------------------------------- KYA KARU's own AI key, bot links

/** All AI requests in a day on KYA KARU's own key (chat and photos together). */
export function aiDailyCap(): number {
  const n = Number(process.env.AI_DAILY_LIMIT?.trim() || NaN);
  return Number.isInteger(n) && n >= 0 ? n : 500;
}
export const AI_PER_IP_HOUR = 60;
export const LINKS_PER_IP_HOUR = 40;

const visitor = (ip: string | null) => createHmac('sha256', process.env.AUTH_SECRET ?? '').update(`ip:${ip ?? 'unknown'}`).digest('base64url').slice(0, 22);

/** The app's own per-student counts come from the browser and can be faked; these can't. */
export async function allowOurAi(ip: string | null, c: Counter = counter()): Promise<boolean> {
  if ((await c.hit(`kk:ai:ip:${visitor(ip)}`, HOUR)).n > AI_PER_IP_HOUR) return false;
  return (await c.hit('kk:ai:all-d', DAY)).n <= aiDailyCap();
}

/** Each new Telegram link is a record in the bot's file, so nobody may make them endlessly. */
export async function allowLink(ip: string | null, c: Counter = counter()): Promise<boolean> {
  return (await c.hit(`kk:link:ip:${visitor(ip)}`, HOUR)).n <= LINKS_PER_IP_HOUR;
}

// ---------------------------------------------------------------- sending

export type SendGate = { ok: true } | { ok: false; reason: 'wait' | 'daily'; waitS: number };

/** All login emails in a day. Default 250: under Brevo's free 300. */
export function dailyCap(): number {
  const n = Number(process.env.MAIL_DAILY_LIMIT?.trim() || NaN);
  return Number.isInteger(n) && n > 0 ? n : 250;
}

const HOUR = 3600;
const DAY = 24 * HOUR;
/** A whole hostel can share one Wi-Fi address, so this is generous and has no gap between people. */
export const PER_IP_HOUR = 40;
export const PER_EMAIL_HOUR = 6;
export const PER_EMAIL_DAY = 12;
export const GAP_S = 30;

/**
 * May a code go out? Checked in order, stopping at the first no, so a blocked visitor can't use up
 * someone else's emails or the day's total. With no trusted address, everyone counts as one visitor.
 */
export async function allowSend(email: string, ip: string | null, secret: string, c: Counter = counter()): Promise<SendGate> {
  const id = (v: string) => createHmac('sha256', secret).update(v).digest('base64url').slice(0, 22);
  const mail = id(`email:${email}`);
  const rules: readonly (readonly [string, number, number, 'wait' | 'daily'])[] = [
    [`ip:${id(`ip:${ip ?? 'unknown'}`)}`, PER_IP_HOUR, HOUR, 'wait'],
    [`gap:${mail}`, 1, GAP_S, 'wait'],
    [`mail-h:${mail}`, PER_EMAIL_HOUR, HOUR, 'wait'],
    [`mail-d:${mail}`, PER_EMAIL_DAY, DAY, 'wait'],
    ['all-d', dailyCap(), DAY, 'daily'],
  ];
  for (const [key, max, windowS, reason] of rules) {
    const { n, ttlS } = await c.hit(`kk:otp:${key}`, windowS);
    if (n > max) {
      if (reason === 'daily' && n === max + 1) console.error(`[limits] the day's ${max} login emails are used up (MAIL_DAILY_LIMIT)`);
      return { ok: false, reason, waitS: ttlS };
    }
  }
  return { ok: true };
}

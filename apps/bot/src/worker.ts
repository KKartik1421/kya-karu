/**
 * Bunty on Cloudflare's free plan (ADR 0065): the same bot, always on, with no computer of ours.
 *
 * - Telegram calls /telegram for every message (a webhook) instead of us asking.
 * - Cloudflare's clock wakes Bunty every minute for the reminders.
 * - One "Durable Object" holds every connection, so there is only ever one Bunty.
 *
 * Downloaded copies of KYA KARU call it directly, so it trusts no shared secret: a connection's own
 * 192-bit token is the key to it, and new connections are limited per address and in total.
 * Set up with `pnpm --filter @kyakaru/bot online` (docs/launch-setup.md).
 */
import { appRoute } from './api';
import { Bunty } from './bot';
import { Store, type Link } from './store';
import { realTelegram, type Telegram, type TgUpdate } from './telegram';

// The few Cloudflare types used, so the app doesn't have to install Cloudflare's tools.
interface Storage {
  list(o: { prefix: string }): Promise<Map<string, unknown>>;
  put(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
}
export interface ObjectState {
  readonly storage: Storage;
  blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T>;
  waitUntil(p: Promise<unknown>): void;
}
interface Stub {
  fetch(req: Request): Promise<Response>;
}
export interface Env {
  readonly TELEGRAM_BOT_TOKEN?: string;
  readonly BOT_USERNAME: string;
  readonly BUNTY: { idFromName(name: string): unknown; get(id: unknown, o?: { locationHint: string }): Stub };
}

const MAX_BODY = 200_000;
/** A whole hostel can share one Wi-Fi address. */
const LINKS_PER_ADDRESS_HOUR = 40;
/** Connections started but not finished in Telegram; each is forgotten after 15 minutes. */
const MAX_WAITING = 2000;
// shortcut: the free plan allows 50 outside calls per run, so 40 reminders a minute. Move to the paid plan past a few hundred students.
const PER_TICK = 40;

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** Proves a call really comes from Telegram. Made from the bot token, so there's nothing extra to keep. */
export async function webhookSecret(token: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`kyakaru-webhook:${token}`));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Takes the same time wherever the first difference is. */
function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return diff === 0;
}

const bunty = (env: Env) => env.BUNTY.get(env.BUNTY.idFromName('bunty'), { locationHint: 'apac' });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (pathname === '/health') return json(200, { ok: !!env.TELEGRAM_BOT_TOKEN, username: env.BOT_USERNAME, test: false });
    if (!env.TELEGRAM_BOT_TOKEN) return json(503, { error: 'bot-off' });
    if (req.method !== 'POST') return json(405, { error: 'method' });
    if (pathname === '/telegram' && !same(req.headers.get('x-telegram-bot-api-secret-token') ?? '', await webhookSecret(env.TELEGRAM_BOT_TOKEN))) return json(401, { error: 'secret' });
    if (!['/telegram', '/link', '/sync', '/ack', '/unlink', '/test'].includes(pathname)) return json(404, { error: 'route' });
    return bunty(env).fetch(req);
  },
  async scheduled(_event: unknown, env: Env): Promise<void> {
    if (env.TELEGRAM_BOT_TOKEN) await bunty(env).fetch(new Request('https://bunty/tick', { method: 'POST' }));
  },
};

export class BuntyObject {
  private bot!: Bunty;
  private readonly saved = new Map<string, string>();
  private dirty = false;
  private hits = { hour: 0, by: new Map<string, number>() };

  constructor(
    private readonly state: ObjectState,
    env: Env,
    tg?: Telegram,
  ) {
    void state.blockConcurrencyWhile(async () => {
      const links: Record<string, Link> = {};
      for (const [key, text] of await state.storage.list({ prefix: 'link:' })) {
        const link = JSON.parse(text as string) as Link;
        links[link.token] = link;
        this.saved.set(key, text as string);
      }
      const store = new Store(links, () => (this.dirty = true));
      this.bot = new Bunty(store, tg ?? (await realTelegram(env.TELEGRAM_BOT_TOKEN!, env.BOT_USERNAME)), undefined, undefined, (p) => state.waitUntil(p), PER_TICK);
    });
  }

  async fetch(req: Request): Promise<Response> {
    const { pathname } = new URL(req.url);
    try {
      const text = await req.text();
      if (text.length > MAX_BODY) return json(413, { error: 'too-big' });
      let body: Record<string, unknown>;
      try {
        body = (JSON.parse(text || '{}') ?? {}) as Record<string, unknown>;
      } catch {
        return json(400, { error: 'bad json' });
      }
      if (pathname === '/tick') return json(200, { sent: await this.bot.tick() });
      if (pathname === '/telegram') {
        // Answer 200 even when one message fails, or Telegram sends it again and again.
        await this.bot.handle(body as unknown as TgUpdate).catch((e: Error) => console.error('[bunty] update failed', e.message));
        return json(200, {});
      }
      if (pathname === '/link' && !this.mayLink(req.headers.get('cf-connecting-ip') ?? '')) return json(429, { error: 'busy' });
      const r = await appRoute(this.bot, pathname, body);
      return r ? json(r[0], r[1]) : json(404, { error: 'route' });
    } finally {
      await this.persist();
    }
  }

  /** Addresses are only counted in memory and forgotten every hour, never stored. */
  private mayLink(address: string): boolean {
    const hour = Math.floor(Date.now() / 3_600_000);
    if (hour !== this.hits.hour) this.hits = { hour, by: new Map() };
    const n = (this.hits.by.get(address) ?? 0) + 1;
    this.hits.by.set(address, n);
    const all = Object.values(this.bot.store.links);
    return n <= LINKS_PER_ADDRESS_HOUR && all.length - this.bot.store.linked().length < MAX_WAITING;
  }

  /** Writes only the connections that changed (the free plan counts writes). */
  private async persist(): Promise<void> {
    if (!this.dirty) return;
    this.dirty = false;
    const now = new Map(Object.values(this.bot.store.links).map((l) => [`link:${l.token}`, JSON.stringify(l)]));
    const work: Promise<unknown>[] = [];
    for (const [key, text] of now) {
      if (this.saved.get(key) === text) continue;
      this.saved.set(key, text);
      work.push(this.state.storage.put(key, text));
    }
    for (const key of [...this.saved.keys()]) {
      if (now.has(key)) continue;
      this.saved.delete(key);
      work.push(this.state.storage.delete(key));
    }
    await Promise.all(work);
  }
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BotFeed } from '@kyakaru/core/bot';
import { fakeTelegram } from './telegram';
import worker, { BuntyObject, webhookSecret, type Env, type ObjectState } from './worker';

const TOKEN = '1:test';

/** Cloudflare in miniature: storage that outlives the object, and one object behind the worker. */
function cloud() {
  const kept = new Map<string, unknown>();
  let writes = 0;
  const work: Promise<unknown>[] = [];
  const tg = fakeTelegram();
  let ready: Promise<unknown> = Promise.resolve();
  const state: ObjectState = {
    storage: {
      list: async ({ prefix }) => new Map([...kept].filter(([k]) => k.startsWith(prefix))),
      put: async (k, v) => void (writes++, kept.set(k, v)),
      delete: async (k) => kept.delete(k),
    },
    blockConcurrencyWhile: (f) => {
      const p = f();
      ready = p;
      return p;
    },
    waitUntil: (p) => void work.push(p),
  };
  let object: BuntyObject | null = null;
  const env: Env = {
    TELEGRAM_BOT_TOKEN: TOKEN,
    BOT_USERNAME: 'KyaKaruBuntyBot',
    BUNTY: {
      idFromName: (n) => n,
      get: () => ({
        fetch: async (r) => {
          object ??= new BuntyObject(state, env, tg);
          await ready;
          return object.fetch(r);
        },
      }),
    },
  };
  const post = async (path: string, body: unknown, headers: Record<string, string> = {}) => {
    const res = await worker.fetch(new Request(`https://b${path}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers }), env);
    return { status: res.status, json: (await res.json()) as Record<string, never> };
  };
  return { tg, env, kept, post, writes: () => writes, restart: () => (object = null), telegram: async (u: unknown) => post('/telegram', u, { 'x-telegram-bot-api-secret-token': await webhookSecret(TOKEN) }) };
}

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const feed = (): BotFeed => ({
  v: 1,
  lang: 'hinglish',
  days: [0, 1].map((n) => day(Date.now() + n * 86_400_000)).map((date) => ({ date, classes: [{ key: `${date}|s1`, name: 'DBMS', start: '09:00', call: 'must' as const }] })),
  trips: [],
});
const start = (code: string, id = 42) => ({ update_id: 1, message: { message_id: 1, chat: { id }, from: { id, first_name: 'Riya' }, text: `/start ${code}` } });

describe('Bunty on Cloudflare (ADR 0065)', () => {
  afterEach(() => void vi.useRealTimers());

  it('connects, records a tap, and remembers it all after a restart', async () => {
    const c = cloud();
    const { token, code } = (await c.post('/link', {})).json as unknown as { token: string; code: string };
    expect((await c.post('/sync', { token, feed: feed(), prefs: {} })).json).toMatchObject({ linked: false });
    expect((await c.telegram(start(code))).status).toBe(200);
    c.restart();
    expect((await c.post('/sync', { token })).json).toMatchObject({ linked: true, firstName: 'Riya' });
    await c.telegram({ update_id: 2, message: { message_id: 2, chat: { id: 42 }, text: 'aaj sir nahi aaye' } });
    c.restart();
    const { inbox } = (await c.post('/sync', { token })).json as unknown as { inbox: { id: string; text: string }[] };
    expect(inbox.map((i) => i.text)).toEqual(['aaj sir nahi aaye']);
    await c.post('/ack', { token, ids: inbox.map((i) => i.id) });
    await c.post('/unlink', { token });
    expect(c.kept.size).toBe(0);
  });

  it('takes Telegram messages only from Telegram, and app calls only with a real token', async () => {
    const c = cloud();
    expect((await c.post('/telegram', start('abcdefgh'))).status).toBe(401);
    expect((await c.post('/telegram', start('abcdefgh'), { 'x-telegram-bot-api-secret-token': 'x' })).status).toBe(401);
    expect((await c.post('/sync', { token: 'a'.repeat(32) })).status).toBe(404);
    expect((await c.post('/sync', { token: '__proto__'.repeat(3) })).status).toBe(404);
    expect((await c.post('/tick', {})).status).toBe(404);
    expect((await c.post('/link', 'not json')).status).toBe(400);
    expect((await c.post('/link', 'null')).status).toBe(200);
    expect((await c.post('/sync', `"${'x'.repeat(200_001)}"`)).status).toBe(413);
    expect(c.tg.outbox).toHaveLength(0);
  });

  it('limits new connections from one address', async () => {
    const c = cloud();
    const from = (ip: string) => c.post('/link', {}, { 'cf-connecting-ip': ip });
    for (let i = 0; i < 40; i++) expect((await from('1.1.1.1')).status).toBe(200);
    expect((await from('1.1.1.1')).status).toBe(429);
    expect((await from('2.2.2.2')).status).toBe(200);
  });

  it('sends at most 40 reminders a minute and nobody is missed or told twice', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-21T01:35:00Z') }); // 7:05 in India
    const c = cloud();
    const date = '2026-12-21';
    const f = { ...feed(), until: '2026-12-31', days: [{ date, classes: [{ key: `${date}|s1`, name: 'DBMS', start: '09:00', call: 'must' }] }] };
    for (let i = 0; i < 45; i++) {
      const { token, code } = (await c.post('/link', {}, { 'cf-connecting-ip': String(i) })).json as unknown as { token: string; code: string };
      await c.post('/sync', { token, feed: f, prefs: { morning: '07:00' } });
      await c.telegram(start(code, 1000 + i));
    }
    const before = c.tg.outbox.length;
    const minute = async () => {
      const n = c.tg.outbox.length;
      await worker.scheduled({}, c.env);
      return c.tg.outbox.length - n;
    };
    const sent = [await minute(), await minute(), await minute()];
    expect(sent).toEqual([40, 5, 0]);
    const chats = c.tg.outbox.slice(before).map((m) => m.chatId);
    expect(new Set(chats).size).toBe(chats.length);
    // A quiet minute writes nothing (writes are limited on the free plan).
    const w = c.writes();
    await minute();
    expect(c.writes()).toBe(w);
  });
});

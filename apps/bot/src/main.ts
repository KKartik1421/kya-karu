/**
 * Bunty on Telegram (ADR 0056). Run: `pnpm --filter @kyakaru/bot dev`.
 *
 * Settings (apps/bot/.env, never committed; see .env.example):
 *   TELEGRAM_BOT_TOKEN  from @BotFather. Without it the bot runs in TEST MODE: no Telegram,
 *                       messages are kept in an outbox you can read at POST /dev/outbox.
 *   BOT_API_SECRET      shared with KYA KARU's server (apps/web/.env.local).
 *   BOT_PORT            default 3011.   BOT_DATA  default .data/bot.json
 */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Bunty } from './bot';
import { startHttp } from './http';
import { fileStore } from './file-store';
import { fakeTelegram, realTelegram, type Telegram } from './telegram';

// Settings and data live in apps/bot, whatever folder the bot is started from.
const home = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = resolve(home, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
const secret = process.env.BOT_API_SECRET?.trim() || (token ? '' : 'kyakaru-dev-secret'); // test mode: matches the app's dev default
const port = Number(process.env.BOT_PORT ?? 3011);
const host = process.env.BOT_HOST ?? '127.0.0.1';
const { store, flush } = fileStore(resolve(home, process.env.BOT_DATA ?? '.data/bot.json'));

const fake = token ? null : fakeTelegram();
let tg: Telegram;
try {
  tg = token ? await realTelegram(token) : fake!;
} catch (e) {
  console.error(`[bunty] Telegram didn't accept the token in apps/bot/.env (${(e as Error).message}). Copy it again from @BotFather.`);
  process.exit(1);
}
const bunty = new Bunty(store, tg);

if (!secret) console.warn('[bunty] BOT_API_SECRET is empty: KYA KARU cannot talk to the bot.');
startHttp(bunty, { port, host, secret, ...(fake ? { dev: { outbox: fake.outbox, toasts: fake.toasts, push: (u) => fake.push(u as never) } } : {}) });
console.log(`[bunty] ${fake ? 'TEST MODE (no Telegram)' : `@${tg.username}`} · API on http://${host}:${port}`);

// Telegram → Bunty: long polling (no public URL needed).
let offset = 0;
let stopping = false;
(async () => {
  while (!stopping) {
    try {
      const updates = await tg.getUpdates(offset, 25);
      for (const u of updates) {
        offset = u.update_id + 1;
        await bunty.handle(u).catch((e: Error) => console.error('[bunty] update failed', e.message));
      }
    } catch (e) {
      console.error('[bunty] polling', (e as Error).message);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
})();

// The clock: what's due, every 30 seconds.
const clock = setInterval(() => void bunty.tick().catch((e: Error) => console.error('[bunty] tick', e.message)), 30_000);

const stop = () => {
  stopping = true;
  clearInterval(clock);
  flush();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

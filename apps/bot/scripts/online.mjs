/**
 * Puts Bunty online on Cloudflare's free plan (ADR 0065). Run by the founder:
 *   pnpm --filter @kyakaru/bot online
 *
 * 1. Signs in to Cloudflare in the browser (first time only) and uploads the bot.
 * 2. Hands the bot token from apps/bot/.env straight to Cloudflare. It is never shown.
 * 3. Tells Telegram to send messages there instead of to this computer.
 * 4. Writes the bot's public address into the app's settings, which turns Telegram on in downloads.
 * Safe to run again after changing the bot.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const bot = fileURLToPath(new URL('..', import.meta.url));
const web = fileURLToPath(new URL('../../web', import.meta.url));
const stop = (why) => {
  console.error(`\n✋ ${why}`);
  process.exit(1);
};
const report = join(mkdtempSync(join(tmpdir(), 'bunty-')), 'deploy.json');
const wrangler = (args, input) =>
  spawnSync(`npx --yes wrangler@4 ${args}`, { cwd: bot, shell: true, input, stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'], env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: report } }).status === 0;

const env = existsSync(join(bot, '.env')) ? readFileSync(join(bot, '.env'), 'utf8') : '';
const token = env.match(/^TELEGRAM_BOT_TOKEN=(.*)$/m)?.[1].trim();
if (!token) stop('Put TELEGRAM_BOT_TOKEN in apps/bot/.env first (from @BotFather).');

console.log('1/4 Uploading Bunty to Cloudflare. A browser page may open: sign in and allow it.\n');
if (!wrangler('deploy')) stop('The upload did not finish. Read the message above, then run this again.');
const url = readFileSync(report, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l))
  .flatMap((e) => (e.type === 'deploy' ? (e.targets ?? []) : []))
  .find((t) => /^https:\/\/\S+\.workers\.dev$/.test(t));
if (!url) stop('Uploaded, but Cloudflare gave no workers.dev address. Tell Claude.');

console.log('\n2/4 Giving Cloudflare the bot token (not shown).\n');
if (!wrangler('secret put TELEGRAM_BOT_TOKEN', token)) stop('Cloudflare did not take the token. Run this again.');

console.log('\n3/4 Connecting Telegram.');
// The same sum as webhookSecret() in src/worker.ts.
const secret_token = createHash('sha256').update(`kyakaru-webhook:${token}`).digest('hex');
const hook = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ url: `${url}/telegram`, secret_token, allowed_updates: ['message', 'callback_query'] }),
}).then((r) => r.json(), () => ({ ok: false, description: 'no internet' }));
if (!hook.ok) stop(`Telegram said no: ${hook.description}. Run this again.`);

console.log('4/4 Telling the app where Bunty lives.');
const set = (file, values) => {
  let t = existsSync(file) ? readFileSync(file, 'utf8') : '';
  for (const [k, v] of Object.entries(values)) {
    const line = new RegExp(`^${k}=.*$`, 'm');
    t = line.test(t) ? t.replace(line, `${k}=${v}`) : `${t.trimEnd()}\n${k}=${v}\n`;
  }
  writeFileSync(file, t);
};
set(join(web, 'download.env'), { BOT_URL: url, NEXT_PUBLIC_BOT: '1' });
set(join(web, '.env.local'), { BOT_URL: url });

console.log(`\n✅ Bunty is online: ${url}\nStop the bot on this computer if it is running. Then tell Claude "bot is online".`);

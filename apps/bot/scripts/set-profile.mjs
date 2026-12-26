/**
 * Sets Bunty's Telegram profile (ADR 0056): description, short about text, the command menu and the
 * profile picture (assets/bunty-dp.jpg, Bunty on an orange glow). Run once after making the bot, or after
 * changing the words: `node apps/bot/scripts/set-profile.mjs`. Reads the token from apps/bot/.env.
 */
import { readFileSync } from 'node:fs';
const env = readFileSync(new URL('../.env', import.meta.url), 'utf8');
const token = env.match(/^TELEGRAM_BOT_TOKEN=(.*)$/m)[1].trim();
const api = (m, body) => fetch(`https://api.telegram.org/bot${token}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());

const description = `🐓 Bunty from KYA KARU: tera attendance buddy.

☀️ Har subah: aaj ki classes, aur kaunsi skip kar sakta hai
🔴 jaana padega · 🟠 chala ja · 🟡 teri marzi · 🟢 skip kar
🎫 Trip se pehle: "ticket book kar" reminder
📝 Har shaam: ek tap mein classes mark kar

Bunty yahan chat nahi karta: bas yaad dilata hai aur jo tu mark kare, note karta hai.

Connect: KYA KARU app → Bunty → Bunty on Telegram → Start.`;
const short = '🐓 Bunty · KYA KARU: subah ka class plan, trip reminders, shaam ko tap-to-mark. Bunk smart, attendance safe.';
const commands = [
  { command: 'routine', description: 'Aaj ki classes, kab aur kaunsi' },
  { command: 'mark', description: 'Classes mark kar (aaj ya pichhle din)' },
  { command: 'time', description: 'Roz ka plan kab chahiye' },
  { command: 'stop', description: 'Bunty ko disconnect kar' },
];
console.log('description', description.length, (await api('setMyDescription', { description })).ok);
console.log('short', short.length, (await api('setMyShortDescription', { short_description: short })).ok);
console.log('commands', (await api('setMyCommands', { commands })).ok);
// Profile photo: newer Bot API versions allow it; otherwise BotFather does it.
const form = new FormData();
form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://dp' }));
form.append('dp', new Blob([readFileSync(new URL('../assets/bunty-dp.jpg', import.meta.url))], { type: 'image/jpeg' }), 'bunty-dp.jpg');
const p = await fetch(`https://api.telegram.org/bot${token}/setMyProfilePhoto`, { method: 'POST', body: form }).then((r) => r.json()).catch((e) => ({ ok: false, description: e.message }));
console.log('photo', p.ok, p.ok ? '' : p.description);

# 0056 — Bunty on Telegram: reminders and tap-to-mark on the phone

**Status:** Accepted
**Date:** 2026-12-20
**Deciders:** Founder ("a WhatsApp or Telegram bot, whichever is easier… Bunty doesn't reply, just records your response and gives you a reminder"), Claude (picked Telegram, designed and built it)

## Context

The browser extension (ADR 0051/0052) only reaches laptops. Students live on their phones, and push notifications need a server and sign-in (ADR 0033). The founder wants the same reminders on mobile, plus a way to mark classes without opening the app. Bunty must not chat there: he reminds and records.

## Options considered

### WhatsApp (Meta Cloud API)
- Pros: every student has it.
- Cons: needs a Meta business account and a verified phone number; messages Bunty starts (morning plan, trip reminder) must be pre-approved templates and are charged per message; buttons are limited. Too much paperwork and cost before launch.

### Telegram Bot API (chosen)
- Pros: free, no approval, made in 2 minutes with @BotFather; inline buttons that can be edited to show what was tapped; long polling, so the bot runs anywhere with no public URL; students can start it with one link.
- Cons: fewer Indian students use Telegram than WhatsApp (many do for college groups and notes).

### Web push from the app
- Pros: no third app.
- Cons: needs a server, sign-in and a service worker push setup, unreliable on iPhones; no tap-to-mark from the notification.

## Decision

A small **bot service, `apps/bot`** (Node + TypeScript, run with `tsx`, no framework), talking to the Telegram Bot API by long polling:

- **Morning plan** at the time the student picks: today's unmarked classes with Bunty's call: 🔴 must go, 🟠 go, 🟡 your call, 🟢 can skip. Also urgent notes (holiday or exams tomorrow) and the overall % with safe bunks left. It's skipped after noon and on trip days.
- **Trip reminder** the chosen number of days before (1/2/3/5/7, default 2), in the morning: book your tickets.
- **Evening mark buttons** at the chosen time: per class ✅ Gaya / ❌ Bunk / 🚫 No class / ✚ Leave, and for the whole day ✅ Sab gaya / 🏖️ Chhutti thi. A tap gets a "Noted ✅" toast and the buttons show the choice; `/mark` brings them back any time.
- **Typed lines** ("aaj DBMS nahi gaya") get a 👍 and are noted. **Bunty never replies with chat.**

The **app does the maths** (rule 2 of the vision): `lib/bot-feed.ts` builds the next 7 days from Bunty's plan, and `TelegramSync` sends it with the times through `/api/bot/[action]` (KYA KARU's server adds the shared `BOT_API_SECRET`; the browser never talks to the bot). It sends on open, on changes, on focus and every minute while open. On the same sync the app pulls what was tapped or typed, applies it as if marked on Today (Bunty's call is kept as his advice; typed lines go through Bunty's own phrases, no AI; nothing in the future), acks it, and Bunty pops up "Telegram se ✅ 3 classes mark hui".

**Connecting:** "Connect Telegram" makes a secret token (kept with the account on the device) and a one-time code. Telegram opens `t.me/<bot>?start=<code>`, and Start links the chat. `/stop` or "Disconnect" removes it. The bot stores only the link, the 7-day feed (subject short names, times, Bunty's call, overall %), the times, and taps not yet picked up: never email, password or the full plan. It's a JSON file now and a table at launch.

The pure parts (message text, buttons, what's due) live in `@kyakaru/core/bot` with tests. **Test mode**: with no `TELEGRAM_BOT_TOKEN`, the bot runs without Telegram, keeps sent messages in an outbox, and accepts pretend updates, so everything can be tried end to end.

## Consequences

- Taps reach the plan only when the app is next opened (the plan lives on the device). This is fine for marking, and the app says so. After the cloud sign-in, the server can apply them straight away.
- The bot must run somewhere always-on for reminders to go out: a tiny VPS or a free tier (Railway, Fly.io, Render). It needs `TELEGRAM_BOT_TOKEN` and `BOT_API_SECRET`. The web server needs `BOT_URL` and the same `BOT_API_SECRET`.
- Visible in three places: a "Bunty bahar bhi · outside the app" strip in Bunty's section (Telegram + browser extension cards), a Telegram card on Me, and a row in Bunty's settings. The extension card on Me now has an anchor (`/me#bunty-extension`).
- WhatsApp can be added later behind the same feed and inbox if students ask for it.

## Addendum, 2026-12-20 (same day, founder review)

Refinements, not a change of decision:
- **The last 3 days go to the bot too**, so /mark can catch up a missed evening (Friday's on a Monday). Past days with everything marked are left out.
- **Taps for a coming day wait** on the bot until that day (the app doesn't acknowledge them early); the toast says "Us din count hoga".
- **"Show now" buttons** on the Telegram page: the morning plan or the mark buttons right away, for today or the next class day. Titles say Aaj, Kal or the date.
- **Bot status on the page** (online with @username, test mode, or off) and a **QR code** in the waiting step, to open the bot on a phone from a laptop.
- **Running it:** the launch entry `bot` (tsx watch) runs the bot from the repo root; after pasting the token, restart it once (it reads `apps/bot/.env` at start). Settings and data are found from the bot's own folder.
- **The bot's profile** (description, short about, /mark and /stop menu, profile picture) is set from code: `pnpm --filter @kyakaru/bot set-profile` (`apps/bot/scripts/set-profile.mjs`). The picture, `apps/bot/assets/bunty-dp.jpg`, is Bunty's still cut out from its cream background and put on a Bunty-orange glow.
- **Connect opens the Telegram app itself** (`tg://resolve?domain=<bot>&start=<code>`), not a browser tab; "App nahi khula? Browser mein khol" (t.me) and the QR code stay as fallbacks.

## Addendum 2, 2026-12-20: marking is three taps, and a warning after a bunked must-go class

The founder: "when I click on option mark, Bunty again asks me… कौन सी वाली class mark करनी है… then asks class attend ki, skip ki या bunk ki या क्लास नहीं हुई… and Bunty says analysis updated, and that's it." And: if a class Bunty called important is marked not attended, Bunty takes a moment, then sends a separate message that the routine has a problem and the analysis is updated, to check on the website.

- **One card, three steps, each editing the same message** (`editMessageText`):
  1. **Which class?** One button per class still to mark (▫️ not yet, or its pick like "❌ OS · 11:00 AM → Bunk"), plus ✅ Sab gaya / 🏖️ Chhutti thi.
  2. **Kya hua?** ✅ Attend ki · ❌ Bunk / skip ki · 🚫 Class nahi hui · ✚ Leave thi · ‹ Wapas.
  3. **✅ Analysis update ho gaya**, the line noted, and "📝 Baaki N classes mark kar" (or "✏️ Kuch badalna hai?" when none are left).
- **Where marking starts:** the evening reminder is step 1; the morning plan has a "📝 Classes mark kar" button that opens step 1 as a new message (the plan stays readable); `/mark` too.
- **Bunk warning:** marking a 🔴 must-go or ⭐ starred class as bunked sends, about 4 s later, "⚠️ Dhyan de: teri routine mein problem aa gayi… Analysis update kar diya… KYA KARU khol ke naya plan dekh le." Once per class (re-tapping Bunk doesn't repeat it).
- **Honest limit:** the bot holds no maths. "Analysis updated" means the mark is recorded; the new numbers and plan are computed by the app the next time it opens (the app already re-plans in real time from marks). The warning is decided from Bunty's own call on that class, which the app sent in the feed.
- **Button data:** `s|<key>` pick a class, `l|<date>` back to the list, `L|<date>` a new list message; `m|…` / `d|…` unchanged, so buttons on cards sent before this change still record.
- **Rejected:** keeping all four answer buttons under every class at once (the old card): the founder wants one question at a time; replying with fresh messages for each step (clutters the chat).

## Addendum 3, 2026-12-20: the student picks when the day's plan comes

The founder: "Does Bunty ask me to set a reminder time? … the website knows when the class starts … Bunty should have 2-3 options… in the evening or early in the morning", for the bot and the extension.

- **Three choices** (`BotPrefs.planAt`): 🌙 **the night before** (default 9:30 PM, "Kal ka plan"), ☀️ **a morning time** (the old behaviour, still the default for existing links), ⏰ **before the first class** (30 min to 2 h; worked out each day from the first class still to mark, never before 5 AM). Pure rule in `planDue()`; `dueBotMessages` sends tomorrow's plan at night and skips "before" once every class has started.
- **Bunty asks:** right after Start, a second message "⏰ Roz ka plan kab bheju?" with the three buttons (`t|night|morning|before`); `/time` asks again (added to the command menu). The tap takes effect on the bot at once and reaches the app as an inbox item (`plan-at`); until the app has applied it, the bot keeps it over the app's older copy.
- **In the app:** the Telegram page's plan row has the same three choices and the time for each.
- **Rejected:** a separate reminder per class (the founder asked for one calm plan, not hourly pings); computing the first class on the bot (it has the feed's class times, but the rule lives in core so both agree).
- **The connection never expires; the plan does.** The bot holds what the app last sent: the next 7 days and upcoming trips, refreshed every time KYA KARU is opened. A day before that runs out, Bunty sends once "📲 KYA KARU ek baar khol de… Connection chalu rahega." Reconnecting is never needed; only `/stop` or Disconnect ends it.
- **Feed end date:** the feed carries `until` (the last date it covers), because days with no classes aren't listed. A missed night send (bot off) is sent the next morning instead, once.

## Note, 2026-12-21: class changes reach the bot by themselves

Swaps, teacher leaves and finished subjects ([ADR 0057](0057-real-college-life-class-changes.md)) change the class list that the 7-day feed is built from, so the morning plan and the mark buttons show the right classes with no bot change. Typed lines like "Sharma sir 2 hafte chhutti pe" are understood by the same phrases when the app next opens.

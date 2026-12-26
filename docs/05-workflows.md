# Workflows

How to work on KYA KARU day to day. **Last updated:** 2026-12-19

## First-time setup

1. Install **Node 22+** (see `.nvmrc`).
2. Turn on Corepack once, so the `pnpm` command exists (it uses the version pinned in `package.json`):
   ```powershell
   corepack enable
   ```
   If that fails with a permissions error on Windows, run the terminal as administrator once, or use `npm install -g pnpm@10.34.10` instead.
3. Install dependencies from the repo root:
   ```powershell
   pnpm install
   ```

## Photo reading settings (optional)

Files and photos work with no setup: photos are read on the phone ([ADR 0063](decisions/0063-photos-read-on-the-phone.md)). `next.config.ts` copies the reader's files to `apps/web/public/ocr/` (not committed). The AI settings below are only a backup for photos the phone can't read, and cost the owner ([ADR 0025](decisions/0025-photo-reader-chain-own-keys-files.md)):

1. Copy `apps/web/.env.example` to `apps/web/.env.local` (never committed).
2. Pick what to use:
   - **Your Claude account (paid):** run `ant auth login` in your own terminal (or set `ANTHROPIC_API_KEY`). Each photo is one Opus call on your account.
   - **Free backup:** put a Google AI Studio key in `GEMINI_API_KEY`. On Google's free plan, Google may use the photos to improve its products.
   - **No reading on the owner's keys (the choice since 2026-12-26):** leave the keys empty, or set `PHOTO_READERS=none`. Students then add their own AI key in the app ("Use your own AI"), or upload files.
   - **A few free photos per student:** `PHOTO_FREE_LIMIT=2` (counted on the device until sign-in exists).
3. Restart `pnpm dev`.

Bunty's chat uses the same readers for messages his phrases miss (`CHAT_READERS`, defaulting to `PHOTO_READERS`), at most `CHAT_DAILY_LIMIT` (20) a day per student; see [ADR 0028](decisions/0028-bunty-ai-helper.md). Attendance maths, the graphs and phrase marking never use AI.

## Everyday commands (from the repo root)

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the web app at http://localhost:3000 |
| `pnpm check` | Typecheck + all tests, every package (run before committing) |
| `pnpm test` | Tests only |
| `pnpm build` | Production build of the web app |
| `pnpm --filter @kyakaru/core test:watch` | Re-runs core tests on every save |

## The download version (ADR 0064)

`pnpm download` builds and starts the version students get from GitHub, at http://localhost:3002. It has its own build folder (`.next-download`) and its own saved data, so it never touches the normal app. Its settings are in `apps/web/download.env`: that file is public, so never put a key in it.

## Adding things

- **A feature:** follow [adding-a-feature.md](adding-a-feature.md). Start with its registry entry in `packages/core/src/features.ts`.
- **A number the student sees:** write it as a pure function in `packages/core`, with tests, before any screen uses it. Prefer a brute-force check in the tests (see `attendance/maths.test.ts`), which already caught one bug in the spec's formula.
- **New tech:** follow "How we add new tech" in [03-tech-stack.md](03-tech-stack.md).
- **A design touch** (animation, hover, effect): add it, then log it in [design/additions.md](design/additions.md) (ADR 0012).

## Testing offline and install (ADR 0032)

The service worker only runs in production builds, so the dev server always shows fresh code.

1. `pnpm build`, then start the `web-prod` preview (port 3001, in `.claude/launch.json`), or `node apps/web/node_modules/next/dist/bin/next start apps/web --port 3001`.
2. Open http://localhost:3001 once and wait a few seconds: the worker saves every screen.
3. Stop the server (or use the browser's offline mode) and reload: the app should still open, with the offline pill.
4. To reset: browser DevTools → Application → Service workers → Unregister, and Clear storage. Port 3001 keeps its own data, separate from the dev server's.

New screen? Add it to `apps/web/lib/offline-pages.ts`; `pnpm check` fails until you do.

## Trying the Bunty browser extension (ADR 0051)

1. Start the app (`pnpm dev`).
2. Chrome or Edge: open `chrome://extensions`, switch on **Developer mode**, **Load unpacked**. In the folder window paste `F:\KYA KARU\extensions\bunty` into the address bar, Enter, **Select Folder**.
3. Open `http://localhost:3000` once. Bunty's settings now say "Bunty in your whole browser: On".
4. Click the Bunty toolbar icon (pin it from the 🧩 menu): pick the morning time, then **Show a test reminder**. On Windows, Chrome's notifications must be allowed (Settings → System → Notifications).
5. After changing `extensions/bunty/`, press the reload ↻ on its card in `chrome://extensions`.

## Trying the login (ADR 0053)

- Two checks (ADR 0055): a new email gets a code, then makes a password; a returning one types the password, then the code. While developing the code shows on the card.
- Open the app, then **🔑 Login** in the website rail, the app menu or Me. The curtain clip plays in full once per browser; to see it again, delete the `kyakaru:curtain-seen` entry in the browser's site storage.
- Accounts live in this browser only. The first one takes over the plan you already had; **Me → Log out** keeps every account's plan on the device.
- New login clips: follow [design/05-login-page.md](design/05-login-page.md) § 5 (remove the watermark, cut clip A where it matches clip B, loop clip B).

## Login codes by email (ADR 0055)

- **While developing** nothing is needed: the code shows on the login card ("🧪 Test mode") instead of an email.
- **Before going public**, in `apps/web/.env.local`:
  1. `AUTH_SECRET` = a long random string (32+ characters). Keep it secret; changing it ends every code in flight.
  2. **Sender.net (founder's choice, 15,000 a month free):** needs a domain you own. Sender → Settings → Domains → add the domain and put the DNS records it shows at your domain registrar, wait for "Authenticated". Then Settings → API access tokens → Create; put it in `SENDER_API_KEY` and an address on that domain (e.g. `login@yourdomain`) in `MAIL_FROM`.
  2b. **Or** make a free [Brevo](https://www.brevo.com) account, verify the sender address (Senders → Add), then SMTP & API → API keys → Generate. Put it in `BREVO_API_KEY`, and the sender address in `MAIL_FROM`. (Or Resend: `RESEND_API_KEY`, needs your own domain.)
  3. Restart the app and log in with your own email once to see the email arrive.

### Before launch: stop login email abuse (ADR 0060)

The limits work by themselves. On Vercel, add both free services for full protection, as environment variables on the live site:

1. **Shared counts:** make a free Redis database at [Upstash](https://upstash.com), open its REST API section, and copy the URL and token into `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
   The same counts limit our own AI key: `AI_DAILY_LIMIT` calls a day in all (default 500, [ADR 0062](decisions/0062-health-check-limits-headers-backup.md)).
2. **Human check:** in [Cloudflare](https://dash.cloudflare.com) → Turnstile, add a widget (Managed) for your domain. Put the site key in `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and the secret key in `TURNSTILE_SECRET_KEY`, then deploy again (the site key is built into the page).
3. `MAIL_DAILY_LIMIT`: keep it under your email plan's daily number (250 suits Brevo's free 300).
4. Not on Vercel? Set `CLIENT_IP_HEADER` to the header your proxy sets. Without it everyone shares one limit of 40 codes an hour.

To try the human check locally, use Cloudflare's public test keys: site `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`.

## Bunty on Telegram (ADR 0056)

**Online (ADR 0065):** `pnpm --filter @kyakaru/bot online` puts it on Cloudflare; steps in [launch-setup.md](launch-setup.md). While it is online, a bot on a computer with the same token gets no messages. The steps below are for a computer.

- **Try it with no Telegram (test mode):** `pnpm --filter @kyakaru/bot dev` and `pnpm dev`. Bunty's section → **Bunty on Telegram** → Connect. In test mode the Start link can't open a real bot; pretend Start with `POST http://127.0.0.1:3011/dev/update` (header `x-kk-secret: kyakaru-dev-secret`, body `{"message":{"message_id":1,"chat":{"id":1},"text":"/start <code>"}}`), and read what Bunty sent at `POST /dev/outbox`.
- **Run it here:** the Browser pane's launch entry `bot` (or `pnpm --filter @kyakaru/bot dev`). After changing `apps/bot/.env`, restart it (stop and start `bot` again): it reads the file only when it starts. The Telegram page shows "Bot online · @name", "Test mode" or "Bot band hai".
- **Make the real bot (once, ~2 minutes):** in Telegram open **@BotFather** → `/newbot` → a name ("Bunty · KYA KARU") and a username ending in `bot`. Copy the token. Then set its description, about text, command menu and profile picture in one go: `pnpm --filter @kyakaru/bot set-profile` (edit the words in `apps/bot/scripts/set-profile.mjs`).
- **Settings:** `apps/bot/.env`: `TELEGRAM_BOT_TOKEN` (paste it), `BOT_API_SECRET` (already filled). `apps/web/.env.local`: the same `BOT_API_SECRET` (already filled), and `BOT_URL` if the bot isn't on the same machine. Never commit either file.
- **Reminders arrive only while the bot runs.** On this laptop that means while it's on and the bot is running; for every day, host it on a small always-on server at launch.
- **Run:** `pnpm --filter @kyakaru/bot start`. It must stay on for reminders to go out (a small always-on server at launch). It needs no public URL.

## Yearly tasks

- **Indian holiday and festival list:** before each year starts, copy next year's major holidays and festivals (all religions) from **drikpanchang.com's Indian calendar**, spot-checking against timeanddate.com only for typos and the gazetted / restricted / observance type. Add it as `packages/core/src/calendar/data/india-<year>.ts` (copy the 2027 file), register it in `data/index.ts`, and run `pnpm check` (tests check every date against its printed weekday and that there are 17 national holidays). Where the two sites disagree, use drikpanchang's date and note the difference in a comment ([ADR 0016](decisions/0016-holidays-from-indian-calendar.md)).

## Documentation

A change isn't finished until its docs are updated: ADR for decisions, a build-log entry per work session, agent docs for agents (see CLAUDE.md).

## Design prototypes

`design/` holds standalone HTML prototypes outside the pnpm workspace. The Claude desktop app's preview configs in `.claude/launch.json` serve them (`home-prototype`, design explorations) and the real app (`web`).

## Re-checking ticket booking rules

The trip-home plan uses `BOOKING_RULES` in `packages/core/src/calendar/exams.ts` (train: 60 days ahead, 8 AM; Tatkal the day before, 10 AM AC / 11 AM non-AC; bus: about 30 days). Each rule has a `checked` date. When Indian Railways changes its rules, update the numbers and the date, and the tests in `exams.test.ts`.

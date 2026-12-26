# Launch setup: what only the founder can do

Accounts must be made by the founder. Everything here has a free plan or a small monthly cost; check the price on the site before choosing. Paste keys only into settings files or the host's settings page, never into a chat.

> **Plan since 2026-12-26 (founder):** no public website until 4 or 5 of the guides are built. Until then KYA KARU is software students download from GitHub and run on their own computer. Only steps 1 and 3 apply now; the others wait for the website. The download itself still needs work: see [todo.md](todo.md).

## 1. Put the code online (needed first)

1. Make a free GitHub account and a **private** repository.
2. Tell Claude "push to GitHub", with the repository's address.

## 2. The website

1. Sign up at a host that runs Next.js (Vercel is the simplest) with the GitHub account, and import the repository.
2. Set the root folder to `apps/web`.
3. Copy the settings from `apps/web/.env.local` into the host's settings page. Leave the AI keys empty: photos are read on the phone ([ADR 0063](decisions/0063-photos-read-on-the-phone.md)).

## 3. Bunty's Telegram bot, always on (free)

It runs on Cloudflare's free plan ([ADR 0065](decisions/0065-telegram-bot-on-cloudflare.md)). It works without the website.

1. Make a free account at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) and confirm your email. No website or domain is needed.
2. Run this in the project folder:

   ```powershell
   pnpm --filter @kyakaru/bot online
   ```

3. A browser page opens the first time: sign in and press **Allow**. If the window asks for a "workers.dev subdomain", type a short name such as `kyakaru`: it becomes part of the bot's address.
4. Wait for "✅ Bunty is online". The first time, the address needs a few more minutes before it answers. The bot token goes from `apps/bot/.env` straight to Cloudflare; you never paste it.
5. Stop the bot on the laptop, and connect Telegram once more from the app.

Run the same command again whenever the bot's code changes.

## 4. Cloud login (plans on every device)

Today an account and its plan live on one device. To sync them:

1. Make a free project at supabase.com, region Mumbai.
2. In the project's settings, copy the project address and the public ("anon" or "publishable") key into `apps/web/.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Tell Claude "Supabase is ready".

Claude then moves the accounts behind the same functions in `lib/account.ts` and syncs each plan. That code is not written yet: it handles students' data, so it should be built and tested against the real project, not blind. Until then, the Backup card on the Me page moves a plan between devices.

## 5. Smaller ones

- Upstash and Cloudflare Turnstile for login email limits: [05-workflows.md](05-workflows.md).
- The live address in the browser extension: `extensions/bunty/manifest.json`.

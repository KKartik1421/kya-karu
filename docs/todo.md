# To do (notes only)

These are targets the founder has named. **They are notes, not tasks in progress.** Nothing here is started until the founder says "do now" for it. Newest first.

## Waiting for "do now"

**Founder's step-by-step list: [launch-setup.md](launch-setup.md).**

### 1. Cloud sign-in (at launch)

- **Noted:** 2026-12-20
- **What:** the login page is built with accounts on the device ([ADR 0053](decisions/0053-login-and-device-accounts.md)). At launch, swap `lib/account.ts` to Supabase Auth (Google + email OTP) and sync each plan to its account.
- **Unlocks:** reminders from a server (Web Push, [ADR 0033](decisions/0033-reminders-without-push-server.md)), the free-photo limit per student instead of per phone, and the live calendar link ([ADR 0031](decisions/0031-calendar-file-before-live-link.md)).

### 2. Bunty's Telegram bot online (done 2026-12-26)

- **What:** the code is ready ([ADR 0065](decisions/0065-telegram-bot-on-cloudflare.md)). It is online and Telegram is on in the download version. The founder tried it in Telegram: messages and marking work. To update the bot: [launch-setup.md](launch-setup.md), step 3.

### 3. Accounts for the login email limits (at launch)

- **Noted:** 2026-12-22
- **What:** make the two free accounts, Upstash (shared counts) and Cloudflare Turnstile (human check), and add their keys to the live site. The code is ready ([ADR 0060](decisions/0060-login-email-abuse-limits.md)); steps are in [05-workflows.md](05-workflows.md).

### 4. Point the browser extension at the live site (at launch)

- **Noted:** 2026-12-26
- **What:** the extension only listens to localhost. Add the live address to `extensions/bunty/manifest.json` before publishing it.

## Done

- **2026-12-20:** final Phase 1 site update (Telegram & browser section, Bunty's 11 cards, about page, comparison table), plan-time choice for Telegram and the extension, and **`phase-1` merged into `main`** with everything committed, on the founder's "commit all the changes and merge into main".

- **2026-12-20:** login checks (email code + password, new-account confetti) and Bunty on Telegram, with the bot and extension shown in Bunty's section ([ADR 0055](decisions/0055-email-code-and-password.md), [ADR 0056](decisions/0056-bunty-on-telegram.md)).

- **2026-12-20:** login page with Sheru's curtain, device accounts and the meet-the-squad questions ([ADR 0053](decisions/0053-login-and-device-accounts.md), [ADR 0054](decisions/0054-intro-questions-in-the-registry.md)).
- **2026-12-20:** packed all work since `3fb6c0a` into the branch `phase-1` (founder's request: keep it apart until the login page is designed, then merge everything at once).

## Download from GitHub (noted 2026-12-26, partly done)

The founder wants students to download KYA KARU from GitHub and use it online or offline; the public website waits for 4 or 5 guides. Missing for that:

- **An easy start (done):** `Start KYA KARU.bat`; students still install Node.js once ([ADR 0066](decisions/0066-windows-version-easy-start.md)).
- **Done:** app lock instead of email login, reminders in the app, Telegram and the extension hidden ([ADR 0064](decisions/0064-download-version-app-lock.md)).
- **Telegram for downloads:** built and switched on ([ADR 0065](decisions/0065-telegram-bot-on-cloudflare.md)).
- **Phones:** a computer download doesn't run on a phone. Phones wait for the website or the mobile app.
- **Public repository (done 2026-12-27):** licence PolyForm Strict (use, but not copy), and commits use GitHub's no-reply address.

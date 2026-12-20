# To do (notes only)

These are targets the founder has named. **They are notes, not tasks in progress.** Nothing here is started until the founder says "do now" for it. Newest first.

## Waiting for "do now"

### 1. Cloud sign-in (at launch)

- **Noted:** 2026-12-20
- **What:** the login page is built with accounts on the device ([ADR 0053](decisions/0053-login-and-device-accounts.md)). At launch, swap `lib/account.ts` to Supabase Auth (Google + email OTP) and sync each plan to its account.
- **Unlocks:** reminders from a server (Web Push, [ADR 0033](decisions/0033-reminders-without-push-server.md)), the free-photo limit per student instead of per phone, and the live calendar link ([ADR 0031](decisions/0031-calendar-file-before-live-link.md)).

### 2. Host Bunty's Telegram bot somewhere always-on

- **Noted:** 2026-12-20
- **What:** the real @KyaKaruBuntyBot and Brevo login emails are set up, but the bot runs on the founder's computer, so it only works while that is on. At launch, host it on an always-on server. Steps: [05-workflows.md](05-workflows.md) (Bunty on Telegram).
- **Note:** the repo has no remote (no GitHub yet); pushing needs one set up first.

## Done

- **2026-12-20:** final Phase 1 site update (Telegram & browser section, Bunty's 11 cards, about page, comparison table), plan-time choice for Telegram and the extension, and **`phase-1` merged into `main`** with everything committed, on the founder's "commit all the changes and merge into main".

- **2026-12-20:** login checks (email code + password, new-account confetti) and Bunty on Telegram, with the bot and extension shown in Bunty's section ([ADR 0055](decisions/0055-email-code-and-password.md), [ADR 0056](decisions/0056-bunty-on-telegram.md)).

- **2026-12-20:** login page with Sheru's curtain, device accounts and the meet-the-squad questions ([ADR 0053](decisions/0053-login-and-device-accounts.md), [ADR 0054](decisions/0054-intro-questions-in-the-registry.md)).
- **2026-12-20:** packed all work since `3fb6c0a` into the branch `phase-1` (founder's request: keep it apart until the login page is designed, then merge everything at once).

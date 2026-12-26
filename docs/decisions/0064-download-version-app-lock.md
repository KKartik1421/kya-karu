# 0064 — A download version with an app lock and in-app reminders

**Status:** Accepted
**Date:** 2026-12-26
**Deciders:** Founder (download from GitHub first, app lock, reminders in the app only, original app unchanged); Claude (how)

## Context

There is no public website until 4 or 5 guides are built. Until then students download KYA KARU from GitHub and run it on their own laptop. A download can't carry the founder's email or Telegram keys, so email login, the Telegram bot and the browser extension don't work in it. The founder asked for an app lock instead of login, reminders inside the app, and no change to the original app.

## Options considered

### Option A — a separate copy of the app
- Pros: the original can't be touched by accident.
- Cons: every fix has to be made twice.

### Option B — one switch, off by default (chosen)
- Pros: one codebase; the normal build is the same as before.
- Cons: two builds to check.

### Lock: encrypt the plan with the PIN
- Pros: real protection, even from developer tools.
- Cons: a forgotten PIN loses the plan for good, and a 6-digit PIN can be guessed offline anyway. Not chosen; the screens say what the lock does and doesn't do.

## Decision

`NEXT_PUBLIC_EDITION=download` (in `apps/web/download.env`, no secrets, and it blanks the owner's keys) builds the download version into `.next-download`. `lib/edition.ts` is the only place that reads it.

**App lock** (`lib/app-lock.ts`, `components/app-lock.tsx`, `components/login/lock-steps.tsx`):
- Asked on Sheru's curtain at the first opening: 6-digit PIN or password, or "Lock nahi chahiye" (never asked again; Me page can set it later).
- Asked again when the app is closed and reopened, and after 15 idle minutes. Then back to the same screen.
- Only PBKDF2 hashes are stored. Obvious PINs are refused. Five wrong tries mean a 30-second wait, for the rescue code too.
- Forgot it: a rescue code, shown once when the lock is made. Without the code, the browser's site data has to be cleared; a backup file brings the plan back.
- It hides the screens. It does not encrypt: someone using developer tools on that laptop can still read the plan.

**Reminders** (`morningInApp` in `lib/browser-feed.ts`, `ReminderHost`): today's plan until noon and "book your tickets" all day, plus the evening mark reminder, as Bunty pop-ups that stay until closed. They can only show while KYA KARU is open.

**Left out of the download:** email login, Telegram, the extension, and every line on the website and Bunty's page that mentions them.

## Consequences

- Students still need Node.js and commands to run it; a double-click Windows package is the next step ([todo.md](../todo.md)).
- New features that need our server must check `DOWNLOAD`.
- Telegram for downloads is possible later: the bot needs an always-on host and a safe way in without the shared secret ([launch-setup.md](../launch-setup.md)).

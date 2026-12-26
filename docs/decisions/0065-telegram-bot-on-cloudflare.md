# 0065 — Bunty's Telegram bot runs on Cloudflare's free plan

**Status:** Accepted
**Date:** 2026-12-26
**Deciders:** Founder (free, on Cloudflare; students with the download should have the bot); Claude (how)

## Context

The bot ran on the founder's laptop, so it stopped with it. Students who download KYA KARU ([ADR 0064](0064-download-version-app-lock.md)) should be able to use it, but the shared secret between app and bot can't go in a public download.

## Options considered

### Option A — Railway, $5 a month
- Pros: runs the bot as it is.
- Cons: a monthly cost before there are any users.

### Option B — Render or Oracle, free
- Cons: Render's free plan sleeps after 15 minutes and has no disk. Oracle may take back servers that sit idle, which a small bot does.

### Option C — Cloudflare Workers, free (chosen)
- Pros: no cost, never sleeps, nothing to maintain, and past the free limits it stops instead of sending a bill.
- Cons: the bot needed a new outer layer; the free limits below.

## Decision

`apps/bot/src/worker.ts` runs the same `Bunty` class on Cloudflare. Telegram calls it (webhook), a clock wakes it every minute, and one Durable Object holds all connections. `pnpm --filter @kyakaru/bot online` uploads it, passes on the bot token, points Telegram at it and writes its public address into the app's settings, which turns Telegram on in downloads. The computer version (`main.ts`) stays for testing.

**Security without a shared secret:**
- A connection's own 192-bit token, kept only in the student's app, is the key to it.
- New connections: 40 an hour per internet address (a hostel can share one) and 2,000 waiting at most. Addresses are counted in memory only and never stored.
- Telegram's calls carry a secret made from the bot token; anything else gets a 401.
- Cloudflare's tools run through `npx`, so students don't install them.

## Consequences

- **Free limits:** 100,000 requests a day. An open app syncs once a minute, so that is about 1,600 hours of open app a day. Reminders go out 40 a minute, because a run may make 50 outside calls: 200 students on 7:00 all have theirs by 7:05.
- What Bunty's bot stores (the next 7 days' class names and times, his calls, overall %, trips, Telegram first name) now sits in the founder's Cloudflare account. The app says so.
- Telegram sends each message to one place: with the online bot connected, the laptop bot gets nothing. Old connections aren't moved; connect once more.
- Replaces the hosting part of [ADR 0056](0056-bunty-on-telegram.md).

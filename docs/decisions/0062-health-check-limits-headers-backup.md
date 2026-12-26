# 0062 — Before launch: AI and link limits, security headers, a backup file, and never losing a plan

**Status:** Accepted
**Date:** 2026-12-26
**Deciders:** Founder ("run a full check for bugs, security issues"), Claude (design)
**Builds on:** [ADR 0060](0060-login-email-abuse-limits.md) (same counters), [ADR 0053](0053-login-and-device-accounts.md) (plans live on the device)

## Context

The Phase 1 health check found that the 20-a-day AI limit was only counted in the browser, so anyone could call our server directly and use up the founder's AI key. The site sent no security headers. And a plan lives only on one device: a cleared browser, or a saved plan the app could not read, meant it was gone.

## Decision

1. **Our AI key is limited on the server:** 60 calls an hour per visitor and `AI_DAILY_LIMIT` a day in all (default 500), with ADR 0060's counters. A student's own key is never limited.
2. **Telegram connection links:** 40 an hour per visitor.
3. **Security headers on every page** (`next.config.ts`): a content security policy (the site only talks to itself, plus Cloudflare's human check), no framing by other sites, no type guessing, microphone only for us.
4. **Backup file** on the Me page: save the plan as a file, or bring one back after a preview. The Telegram secret is left out. A file that isn't ours changes nothing.
5. **Never overwrite what can't be read:** a damaged plan is kept beside the new one in the browser, and the bot renames a damaged data file. If the phone's storage is full, Bunty says the change wasn't saved.
6. **Undo reverses one change,** not the whole plan, so work done after it stays.

## Rejected

- **Automatic cloud backup:** needs the cloud sign-in, planned for launch.
- **A content policy with a one-time code per page:** stricter, but turns every ready-made page into one built per visit, slower on hostel Wi-Fi. Inline scripts stay allowed; the app never puts typed text in as HTML.

## Consequences

- With no Upstash keys, counts live in one server's memory, as in ADR 0060.
- A new outside service (analytics, images) must be added to the policy or the browser blocks it.
- A backup file isn't locked: whoever has it can read the attendance.

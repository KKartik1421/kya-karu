# 0060 — Login emails: limits that can't be dodged, a daily cap, and a human check

**Status:** Accepted
**Date:** 2026-12-22
**Deciders:** Founder ("fix problem 4"), Claude (design)
**Builds on:** [ADR 0055](0055-email-code-and-password.md) (the code and password stay as they are; this replaces its sending limits)

## Context

The pre-launch review sent 40 login emails out of 40 tries by faking the visitor's address (`X-Forwarded-For`). The free Brevo plan allows 300 emails a day, so one person could stop everyone's login and mail strangers in our name. The old limits also lived in one server's memory (Vercel runs many copies), and the 30-second gap applied to the whole address, so two students on the same hostel Wi-Fi blocked each other.

## Options considered

### Counting: a database (Supabase)
- Pros: planned for the cloud sign-in anyway.
- Cons: not set up yet; a table and clean-up job for numbers that live for minutes.

### Counting: Upstash Redis over HTTPS (chosen, optional)
- Pros: free tier, plain `fetch` with no library, counts delete themselves.
- Cons: one more account.

### Human check: proof of work in our own code
- Pros: no outside service.
- Cons: a bot can easily afford 300 puzzles a day; slow on cheap phones.

### Human check: Cloudflare Turnstile (chosen, optional)
- Pros: free, invisible for most students, no picture puzzles.
- Cons: loads a script from Cloudflare on the login page, which sees the visitor's address; needs a free account.

## Decision

Before a code goes out, in this order, stopping at the first no:

1. **Human check** (Turnstile), when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are both set. A fresh pass for every code. If Cloudflare itself is down, the limits below still hold.
2. **Per visitor:** 40 an hour, with no gap between people. The address comes only from a header the host sets: Vercel's own, or the one named in `CLIENT_IP_HEADER`. With neither, everyone shares one limit. An IPv6 /64 counts as one visitor.
3. **Per email:** 30 s apart, 6 an hour, 12 a day.
4. **Everyone together:** `MAIL_DAILY_LIMIT` a day (default 250, under Brevo's 300).

Counts and code tries go through `lib/auth/limits.ts`: Upstash when `UPSTASH_REDIS_REST_URL` / `_TOKEN` are set, otherwise this server's memory. Emails and addresses are stored only as keyed hashes.

## Consequences

- Faking the address no longer helps, and a blocked visitor can't use up the day's total.
- **On Vercel, both free accounts are needed for full protection.** Without Upstash, each server copy counts alone. Without Turnstile, someone with many real addresses can still use up the day's emails.
- When the daily cap is reached, nobody can get a code until it resets; students already logged in aren't affected. Raise the cap with a bigger email plan.
- The privacy policy must mention Cloudflare (login page) and the hashed counts.
- Supabase Auth, when it comes, has its own limits; this route then goes.

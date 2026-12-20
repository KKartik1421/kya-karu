# 0055 — Login checks: a code sent to the email, plus a password

**Status:** Accepted
**Date:** 2026-12-20
**Deciders:** Founder (asked for an email OTP and "one more factor, like password or date of birth"), Claude (picked the password and built it)

## Context

ADR 0053 made accounts with just an email: anyone typing a classmate's email on the same laptop could open their plan. The founder asked for a one-time code sent to the email, "so we know it's their real email", and a second check. Accounts still live on the device until the cloud sign-in at launch (ADR 0053), so the second check also has to work with no server holding accounts.

## Options considered

### Second check: date of birth
- Pros: nothing to remember.
- Cons: not secret (friends know it, it's on ID cards and Instagram); only 365 × ~10 answers, easy to guess.

### Second check: a password (chosen)
- Pros: secret, the usual thing students expect, works offline on the device.
- Cons: can be forgotten, so it needs a "forgot password" path (the email code covers it).

### Sending the code: Supabase Auth now
- Pros: what launch will use anyway.
- Cons: needs a cloud project and moves every account to the cloud today, which is the launch decision (ADR 0053).

### Sending the code: our own small route + an email service (chosen)
- Pros: no database; the code is never stored (a signed ticket instead); works with Brevo's free plan (300 emails a day, only the sender address verified) or Resend; while developing, the code shows on screen so testing needs no email account.
- Cons: in-memory rate limits only hold on one server; replaced by Supabase at launch.

## Decision

Two checks for every login:

- **Returning student:** email → password → 6-digit code sent to the email → in.
- **New student:** email → code (proves the email) → create a password (8+ characters, typed twice, with a strength bar) → in.
- **Forgot password / older account with none:** email → code → new password → in.

`/api/auth/otp` sends and checks codes. The browser gets a ticket signed with `AUTH_SECRET` (HMAC-SHA256 over email, expiry, nonce and the code), so nothing is stored. Codes last 10 minutes and work once. 5 wrong tries end a code. Sending is limited to 30 s apart and 6 an hour per email (20 per IP). The password is hashed on the device with PBKDF2-SHA256 (210,000 rounds, random salt, Web Crypto) and kept with the account in `lib/account.ts`. The password itself is never stored or sent.

## Consequences

- Login has three short steps instead of one. Each step slides in, step dots show progress, and Sheru reacts: facepalm on a wrong password or code, watch-tap while the account opens. A new student also gets **confetti and "Account ban gaya! 🎉"** before the curtain lifts.
- Email needs a sender before going public: `BREVO_API_KEY` or `RESEND_API_KEY`, plus `MAIL_FROM` and `AUTH_SECRET` in `apps/web/.env.local`. Without them, development shows the code on screen ("Test mode"), and production refuses to log in rather than skip the check.
- Device-only accounts still protect only against someone else on the same device. Real protection across devices comes with the cloud sign-in at launch, which takes over `accountFor`, `signIn` and `signOut` with the same screens.
- Accounts made before this have no password; their next login asks for the code and then a new password.

## Addendum, 2026-12-20 (same day, founder review)

Refinements, not a change of decision:
- **Two buttons on the form: Login and Sign up.** Login asks for email and password together, then sends the code; Sign up sends the code, then makes the password. A wrong tab gets a one-tap switch ("Sign up pe chal →"). The form opens on Sign up on a device with no account, Login otherwise.
- **The email is checked before any code goes out** (`lib/auth/check-email.ts`): its shape, not a throwaway inbox, and its domain must have a mail server (an MX record; the "an address is enough" fallback is left out, because typo domains like gmial.com have an address but no mail server). A DNS outage never blocks login. A likely typo ("gmial.com") is asked about once, with a tap to fix it.
- **Sender.net added as a third provider, used first when `SENDER_API_KEY` is set** (founder's pick: free 15,000 emails a month vs Brevo's 300 a day). Catch: Sender won't send from a Gmail address; `MAIL_FROM` must be on a domain you own, verified in Sender (DNS records). Brevo stays the no-domain option. Provider errors go to the server log (status and message, never the key or the code).

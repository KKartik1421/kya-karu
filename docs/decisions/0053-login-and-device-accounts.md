# 0053 — Login: Sheru's curtain, and accounts on the device until launch

**Status:** Accepted
**Date:** 2026-12-20
**Builds on:** [ADR 0003](0003-initial-tech-stack.md) (Supabase Auth with Google and email OTP at launch), [ADR 0017](0017-local-first-storage.md) (the plan lives on the device)

## Context

The founder designed the login ([design/05-login-page.md](../design/05-login-page.md)): a Login item in the left menu; the screen goes black; Sheru rises and pulls a curtain down; the form stays subtle so Sheru is the star; the login button turns into a loading bar. They generated every clip and still in Gemini, asked for smooth, seamless, blended transitions, and asked that each student keeps their own plan.

There is still no server. Real sign-in (Google, email codes) needs Supabase, a domain and an email sender, all planned for the Phase 1 launch.

## Decision

**Login is real on the device now; the cloud comes at launch.**

- **Device accounts.** Logging in with an email makes (or reopens) an account on this device. No password and no code yet: nothing leaves the device, so there is nothing to protect from others beyond the device lock. Each account keeps its own plan: data key `kyakaru:v1:<id>`, plus its own AI key and Bunty chat. Logged out, the app uses the old guest plan (`kyakaru:v1`).
- **The first account takes over the guest plan**, so nobody loses the semester they set up before logging in. Accounts made later start empty. Logging out keeps everything on the device.
- **One seam for launch.** Everything goes through `apps/web/lib/account.ts` (`signIn`, `signOut`, `useAccount`, `scopedKey`). At launch, Supabase Auth (Google + email OTP) replaces `signIn` and the plan syncs to the account; the screens don't change.
- **The animation, as the founder drew it:**
  1. The 🔑 Login in the website rail, the app side menu and Me (hover prefetches the page and the first clip).
  2. Black cover, then **clip A**: Sheru rises from the dark and pulls the curtain down.
  3. **Blend into clip B** (Sheru idling at the curtain, a seamless 9 s loop): one second of cross-fade cut at the frame where Sheru's pose matches, covered by a warm stage-light bloom (stronger on phones, where the two curtain styles differ most).
  4. The frosted form fades in on the empty side (left on laptops, bottom on phones). Wrong email: the card shakes and a facepalm Sheru badge says "Ye email toh nahi lagta 🤦". Loading: the button becomes a bar with a 🐾 running along it and a watch-tap badge. Done: green "✓ Andar aa ja!".
  5. **Clip C**: the curtain lifts into light; the form fades away; a bone fade leads to the intro questions (first time) or Home.
- **Kind to slow phones and to everyone in a hurry.** Clip A plays in full only the first time on a device; later visits open straight on clip B. Skip is always there. Data Saver or 2G gets the still with a CSS curtain wipe; reduced motion gets the still with no animation. Clip C loads only after the Login tap.

## Options considered

- **Wait for Supabase and ship login at launch.** Rejected: the founder wanted the login now, and per-student plans already help shared family phones and testing.
- **A password per device account.** Rejected: it would look like security without being any, and it would be thrown away at launch.
- **One long video for the whole login.** Rejected: the form needs a loop of unknown length between the pull and the lift, and a single file can't be skipped part-way cheaply.
- **A hard cut from clip A to clip B.** Rejected after testing: the poses jump. The matched cut plus cross-fade plus bloom hides it.

## Consequences

- Plans are per account on the device; clearing the browser still loses them until launch adds the cloud copy. The login card says so in one line.
- `lib/store.ts`, `lib/ai-key.ts` and the Bunty chat read their keys through `scopedKey`, so any new per-student storage must too.
- Media: six clips and four stills in `apps/web/public/login/` (about 7 MB in all; only clip B's poster is saved for offline).

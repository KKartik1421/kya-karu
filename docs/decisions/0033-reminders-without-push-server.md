# 0033: Evening and booking reminders without a push server

**Status:** Accepted
**Date:** 2026-12-19
**Builds on:** [0017](0017-local-first-storage.md) (data on the phone), [0031](0031-calendar-file-before-live-link.md) (calendar file), [0032](0032-offline-and-installable.md) (service worker)

## Context

Phase 1 promises an evening reminder ("mark today's classes"), and the trip planner needs a nudge when ticket booking opens. A real push notification when the app is closed needs a server that knows the student's timetable and push address and sends at 8 PM. Until sign-in exists (ADR 0017) there is no server copy of anyone's data, so there is nothing to send from.

## Decision

Three layers, all free and working today:

1. **Bunty pop-up in the app.** `lib/reminders.ts` decides what's due (pure, tested); `ReminderHost` in the root layout checks every minute and when the app comes back to the front.
   - **Evening:** from the chosen time (default 8 PM; 7/8/9/10 PM or any time) until midnight, if any of today's classes is unmarked. Classes on a saved trip don't count.
   - **Booking:** the evening before booking opens for the predicted trip home (from the chosen time), and that morning until noon; Tatkal morning too.
   - Each reminder shows once (keys kept on the device). Reminders show in every Bunty mode, since the student turned them on separately.
2. **Phone notification** when the student switches it on (asks the browser's permission) and KYA KARU is open in the background or installed and still running. Tapping it opens the right screen (service worker `notificationclick`).
3. **Calendar alarm** for when the app is fully closed: the calendar file (ADR 0031) now has a "📝 Mark today's classes" event with an alarm at the chosen time on every class day, plus the booking and Tatkal reminders it already had. The settings point to it.

Settings live in Bunty's settings sheet ("🔔 Reminders"): evening on/off and time, booking on/off, phone notifications on/off, with plain words about when each one can arrive.

## Also in this change: the install option moves to the menu

Founder feedback (2026-12-19): working offline is a plus point, not the main thing, so installing should be a visible choice, not a big card on Home. This replaces point 3 of [ADR 0032](0032-offline-and-installable.md):

- **Desktop:** an "Install app · Optional · works offline" item in the side menu, above the Ask Sheru card (a soft shine sweeps across it now and then; a pinging indigo dot).
- **Phones:** the same row on the Me tab, and a small pinging dot on the Me icon in the bottom bar while the app isn't installed.
- Home has no install prompt. Everything hides once the app is installed.

## Options considered

| Option | Why not (now) |
|---|---|
| Web Push from a server | Needs sign-in, a database of push subscriptions and a scheduler; comes with accounts. The pure `dueReminders` logic can run on the server then. |
| Periodic Background Sync | Chrome on Android only, installed apps only, and the browser decides when (often every 12+ hours), so "8 PM" can't be promised. |
| Notification Triggers (scheduled local notifications) | Experimental and not shipped in browsers. |
| Reminders only inside the app | Misses the student who doesn't open the app, which is exactly who needs it; the calendar alarm covers that for free. |

## Consequences

- With the app closed and no calendar added, the reminder waits until the app is opened. The settings say this honestly.
- When sign-in and a server arrive, a push channel can be added without changing what's due or the wording.

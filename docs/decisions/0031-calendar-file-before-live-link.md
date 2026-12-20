# 0031: Calendar file now, live calendar link after sign-in

**Status:** Accepted
**Date:** 2026-12-19
**Partly supersedes:** [0015](0015-google-calendar-integration.md) (the Phase 1 part: "a private calendar link"). The later two-way Google connection in 0015 is unchanged.

## Context

ADR 0015 planned a private subscription link (`/api/v1/calendar/<secret>.ics`) that Google, Apple and Outlook fetch by themselves. A link like that has to be served by our server from the student's data. Since ADR 0017 all data lives only on the student's phone; there is no sign-in and no server copy yet. So the server has nothing to serve.

## Decision

1. **Phase 1 ships a calendar file** (`.ics`, made on the phone at `/attendance/calendar`). The student downloads it (or shares it straight to a calendar app) and imports it once. Nothing is uploaded.
2. **What's in it** (each part can be switched off): every class from today to the end of the semester (room, ⭐ test days, lab weight, lenient prof noted), government/college/local holidays and breaks, extra working days, exam periods, Bunty's likely end-sem dates (marked "likely"), saved leave trips, and booking-open and Tatkal reminders for the trip home. Optional reminder 5/10/15 minutes before each class. Classes inside a saved trip are left out.
3. **Format** is written by `packages/core/src/calendar/ics.ts` with no new dependency: CRLF lines folded at 75 bytes (Hindi-safe), reserved characters escaped, class times converted from IST to UTC, all-day events marked free, stable UIDs so a re-import updates events in apps that support it.
4. **Staying in sync:** the app remembers when the file was added and a fingerprint of its events. If classes, holidays, exams or trips change after that, the Today tile and the screen say "changed, add again" (events are rebuilt as of the day the file was added, so days simply passing don't count as a change). The steps tell the student to import into a separate "KYA KARU" calendar, so replacing it never touches their own events.
5. **The live link from ADR 0015 comes with sign-in and sync**, reusing the same `toIcs` builder behind the secret URL.

## Options considered

| Option | Why not (now) |
|---|---|
| Live subscription link now | Needs the student's data on our server, i.e. sign-in, storage and a privacy policy first (ADR 0017). |
| Upload the data just for the link, without accounts | Personal data on a server with no account to delete it from; against "minimal collection". |
| Google Calendar API sign-in | Sensitive-scope verification and a 100-user cap (ADR 0015). |
| An iCalendar library | The format is small; a 120-line builder with tests is easier to keep than a dependency. |

## Consequences

- Changes don't flow into the calendar by themselves; the app's "add again" nudge covers that until the live link exists.
- Google Calendar's phone app can't import files, so Google steps use calendar.google.com (computer or "Desktop site"). iPhone and Outlook import directly.

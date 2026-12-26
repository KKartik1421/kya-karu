# 0061 — Attendance given for any reason, chill mode, and starting late

**Status:** Accepted
**Date:** 2026-12-23
**Deciders:** Founder (both features, "it can be anything, seminar, workshop, cultural program"), Claude (design)
**Builds on:** [ADR 0041](0041-setup-review.md) (one-off days), [ADR 0057](0057-real-college-life-class-changes.md) (class changes), [ADR 0056](0056-bunty-on-telegram.md), [ADR 0052](0052-bunty-extension-three-reminders.md)

## Context

1. A student is at a seminar, workshop, cultural program, sports or anything else for some days, and the HOD gives attendance for them. The app had only a one-day "Workshop / duty" button that marked leave; everything in Holidays & exams counts as no class or bunked.
2. Some students don't care about attendance for weeks. Counting and nagging is useless to them then, but Bunty can still tell them their routine. One day they say "chalo aaj se start kar raha hoon", and need to know what's gone and how to get back.

## Options considered

### Attendance given: work it out on the fly in every calculation
- Pros: nothing extra saved.
- Cons: graphs, the attendance sheet, reports, Telegram and the extension all read marks; each would need the rule, and one missed place gives a wrong %.

### Attendance given: write the marks on each day (chosen)
- Pros: one place (`settle` in `lib/time-away.ts`); everything that reads marks is right by itself; the student can still change one class.
- Cons: the old marks must be remembered so deleting puts them back.

### Not attending: mark everything as bunked every day
- Rejected: fills the record with guesses while the student may not even be looking. Unmarked classes are settled once, when they start again.

### Starting late: ask for every past class
- Rejected: nobody marks 120 classes. All are counted as bunked, with a "Kuch gaya tha?" count per subject.

## Decision

- **Attendance given** (`AppData.duties`): any reason (chips or free text), a first and last day, and "attendance milegi" or "sirf leave". Each class is marked on its own day, never ahead, so today's % is honest. Coming days are already counted on in plans, and Bunty has nothing to decide there. Cancelled classes stay cancelled. Deleting restores the earlier marks.
- **Chill mode** (`AppData.chill`): no numbers, plans, nagging or reminders in the app, Telegram or the extension. The routine still works by voice, chat and `/routine` on Telegram. It is a choice, never switched on by itself: "chill mode on" switches it, a grumble ("kya rakha hai is class mein") only gets an offer.
- **Starting** (`AppData.comeback`): from the chosen day, earlier unmarked classes become bunked (classes the college portal numbers already cover are left out). The comeback plan says, overall and per subject: now %, classes left, how many in a row to get back to the target, on which date, or honestly that it isn't possible any more and the best % reachable. A later day keeps chill mode on until then.
- All the maths is in code: `comeback()` in `packages/core/src/attendance/comeback.ts`.
- Lenient subjects stay out of the comeback plan (ADR 0057).

## Consequences

- "Not marked" nags no longer count classes before the date of a subject's portal numbers. That was a small bug for students who joined mid-semester.
- Telegram sends one line on a day with attendance given ("Seminar: attendance mil rahi hai") and nothing in chill mode, including the "open the app once" message.
- Attendance given is what the student was told. If the college doesn't give it, they change the day; the app can't check.
- If the app isn't opened for days, the marks for those days are written the next time it opens.

# 0050 — Dates & target vs Holidays & exams: a clear split, final end date, exam types

**Status:** Accepted
**Date:** 2026-12-20

## Context

After [ADR 0049](0049-one-job-per-section.md) the founder reviewed the flow and asked for a sharper split and a few gaps closed:

1. The last day of the semester is often only a guess at setup. Once it's known, the student sets it in Dates & target and confirms it is **final**. When that day comes, the whole semester and its report go to the archive by themselves and can't be changed after.
2. The semester graph had its own target picker and slider. Targets should only be set in Dates & target, which gets two buttons, **Dates** and **Target**. Target can be overall or per subject, with a Save; on Save Bunty recalculates everything.
3. Exams need clear types: mid-sem (more than one), end-sem, lab exams, anything else. Holidays shows them all; each has a button that goes to Dates & target to change it (rough or confirmed).
4. Semester breaks (only two) show in Holidays, but are set in Dates & target.
5. Holidays is for personal days off, local holidays (toggle, name optional) and **home trips**: after mid-sem 1, after mid-sem 2, after end-sems, or any dates, as many as wanted. If the exam end is known, Bunty says "go from here; back by this is fine; till this is possible; after that attendance gets hard".
6. If the student saves a risky trip, Bunty (always active) pops up: "I don't think you should do that", with a way to Leave analysis.
7. The section is called **Holidays & exams**.

## Decision

| Section | Sets | Shows (read-only) |
|---|---|---|
| **Dates & target → 📅 Dates** | Degree and semester; first and last class day (exact or rough) with a **"This is the final date"** switch; **every exam** (mid-sem 1/2…, end-sem, lab exams, other; rough / start–end / each paper); **semester breaks** (up to 2) | Working days preview; link to Holidays & exams |
| **Dates & target → 🎯 Target** | College minimum; overall target; **per-subject target and per-subject college minimum**; emergency bunks; medical leave | |
| **Holidays & exams** | Home trips (planner), days off / trips, local holidays, college holidays, extra working days | Exams and semester breaks, each with "Change ↗" to Dates & target |
| **Leave analysis** | (nothing) | Analyses every saved trip; better dates; tickets |
| **Semester graph** | (nothing) | Target shown read-only, links to Dates & target → Target |

Details:

- **Final end date.** `semester.endFinal`. Saving it asks to confirm. `SemesterLock` (mounted in the app layout) moves the semester to My semesters the day after it is over: the last class day, or the last exam within about two months after it (end-sems, labs), whichever is later (`semesterOverDay`). The archived semester has `locked: true`: no Edit button, shown as 🔒 Final. Without a confirmed date, Bunty asks once a day after the last class day; it never archives on a guess.
- **Save recalculates.** Save in Dates & target writes the dates, targets and per-subject targets together, then Bunty says what changed ("Target 75%: 52 safe bunks left overall…"). Numbers are recalculated live everywhere anyway; Save makes it visible.
- **Exam types.** `StoredEntry.examKind` is `mid | end | lab | other`. `examList()` lists them in date order; `examLabel()` names them (Mid-sem 1, Mid-sem 2, End-sem, Lab exams, or the student's name). Only mid and end feed Bunty's exam guess; lab and other exams still count as days off.
- **Home-trip planner.** `stayAdvice()` (in `lib/trip-impact.ts`, maths from core's `leaveImpact`) walks forward day by day from the day after the chosen exam: the last return day where the verdict is still "go", and the last before it turns "risky". The trip it creates is tied to the exam (`afterExam`) and moves with it.
- **Bunty's trip check.** Saving a trip runs the same impact check: risky → "I don't think you should do that 🚫" + "Know more →" to Leave analysis; careful → a softer note; fine → a thumbs up.
- **Shared trip maths.** `impactOf`, `otherPlanned`, `examClash` moved from the Leave analysis page into `lib/trip-impact.ts` so Holidays and Bunty use the same numbers.

## Options considered

- **Keep the graph's target slider as a shortcut.** Rejected: two places to change the same number is what ADR 0049 removed.
- **Archive on the last class day.** Rejected: end-sems and lab exams come after it; the report should include them.
- **Archive on a rough date if nothing is confirmed.** Rejected: a guess could lock a live semester. Bunty asks instead.
- **Breaks editable in both places.** Rejected for the same reason as exams: one place to change a date.
- **A separate "home trip" data type.** Rejected: a home trip is a trip (`PlannedLeave`) with a 🏠 name and, if after exams, an `afterExam` link. Everything that reads trips (Leave analysis, booking, reminders, calendar file) keeps working.

## Consequences

- Students can see where each date is set and where it is only shown; every read-only place has a "Change ↗" that goes there.
- A semester can't be edited after its final day. Mistakes in a confirmed date have to be fixed before it passes.
- Old data still works: exam entries without `examKind` are guessed as mid or end from their dates, as before.

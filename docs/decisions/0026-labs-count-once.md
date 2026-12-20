# 0026 — A lab counts as one class by default

**Status:** Accepted
**Date:** 2026-12-19

## Context

A lab often runs for 2–4 periods (the founder's own timetable has 1:10–5:00 PM labs). Colleges count these differently: some mark one attendance for the whole lab, some mark one per hour. Until now the app guessed "one per period" — a 3-period lab counted as 3 classes, both in the photo reader and in the timetable editor. That guess changes every number a student sees (percentage, safe bunks, how many classes to recover).

The founder confirmed that at their college a long lab counts as **one** class.

## Decision

- Every new class, lab or not, counts as **1** by default, whatever its length.
- The "Counts as" stepper stays in the class editor, so a student whose college counts every hour can raise it (×2, ×3, ×4…) for that class.
- The photo/file reader no longer sets a weight; it keeps the lab's real start and end times only.
- Classes a student already saved keep the weight they have; nothing is rewritten.

## Options considered

| Option | Why not |
|---|---|
| Keep "one per period" for labs | Wrong for the founder's college, and it would make every lab bunk look 3–4× worse than it is. |
| Ask on every lab | Extra friction on the Check it screen for something most students set once. |
| A college-wide setting ("labs count per hour") | Useful later, when we know colleges; for now the per-class stepper covers it. Revisit with sign-in / college data in V2. |

## Consequences

- Attendance maths in `packages/core` is unchanged: it still supports any weight.
- Changed: `apps/web/lib/photo/convert.ts` (no weight from periods), the timetable editor's default and hint, the sample data, and their tests.
- Open: a per-college default once we have college profiles.

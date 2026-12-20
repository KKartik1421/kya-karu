# 0021 — The student's own target, beside the college minimum (and rough end dates)

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

The founder: "75% is the college requirement, but there is a student requirement also. Maybe a student just wants to maintain 70%, or 60%." Students also often don't know the exact last day of classes ("second week of July").

Until now the app had one number, the college minimum, and a graph-only "ideal rate".

## Options considered

### Option A — Only the college minimum
- Pros: simple, always "safe".
- Cons: ignores what the student actually wants; a student happy at 70% gets nagged as if 75% were their goal.

### Option B — Only the student's target
- Pros: one number.
- Cons: hides the rule that can stop them sitting exams.

### Option C — Both: plan to the student's target, always show the college line (chosen)
- Pros: respects the student's choice and stays honest about the real rule.
- Cons: two lines to explain.

For rough end dates, we considered (a) asking for an exact date only, (b) using the middle of the chosen week, and (c) using the **first day** of the chosen week (chosen).

## Decision

1. **My target** is set in semester setup: same as college, college + 5, 85, 90, 70, 65, 60, or any whole number 1–100. It is stored as the existing `ideal` setting, so the graph and setup share one value.
2. **Safe bunks, suggestions and Bunty plan to the target.** The college minimum stays on every screen: the red line on bars, "college 75%" in the headline, and Bunty's strongest warning ("below the college's 75%, you may not sit the exam") is tied to the college number, not the target.
3. A target **below** the college minimum is allowed with a clear warning, and Bunty keeps warning when the student drops below the college line.
4. **Rough end date:** "month + 1st/2nd/3rd/4th/last week". The app counts classes only until the **first day** of that week, so it never promises a bunk the student doesn't have. The student switches to the exact date once it's announced. Maths in `packages/core/src/calendar/rough.ts`, target maths in `attendance/target.ts`, both tested.

## Consequences

- Setup, Today, the graph and Bunty all read the target through one helper (`subjectTarget` / `overallTarget` in `apps/web/lib/model.ts`).
- A rough date makes predictions slightly cautious (up to 6 days of classes not counted as bunk room) until the exact date is entered.

# 0024 — Exceptions: lenient professors and flagged tests

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

The founder: "Some professors are very lenient. Even if you don't attend any of their classes, they are fine with it. Can you make a place for exceptions?" The opposite exception also happens: a lenient (or any) professor announces a test or viva on a given day.

## Options considered

### Option A — Delete the subject from the app
- Cons: loses the real numbers, and the student can't change their mind if the professor starts checking.

### Option B — Give it a 0% minimum
- Cons: the maths still talks about "safe bunks", and it would drag the overall % down silently.

### Option C — A per-subject "lenient professor" switch, plus a per-class "test / viva" flag (chosen)

## Decision

1. **Lenient professor** (per subject, in the subject editor): the subject's real % is still computed and shown, labelled "😎 chill prof, not checked". Its classes are never must-go, never "in danger", and Bunty doesn't warn (he says "Chill prof, no tension"). Implemented as `relaxed` on core's `AttendanceInput`, so suggestions, day plans and reactions all respect it (tested).
2. **Overall %:** a lenient subject is **left out** of the overall by default, with a switch to count it.
3. **⭐ Test / viva today** (per class, on the Today screen): the class becomes a must-go whatever the subject, and Bunty says go. Uses core's existing `important` option.

## Consequences

- Students see honest numbers without nagging where it doesn't matter.
- If a lenient professor starts checking, turning the switch off restores normal planning immediately; no data is lost.

## Later change (2026-12-21)

The switch to count a lenient subject in the overall % was removed by [ADR 0057](0057-real-college-life-class-changes.md): a lenient subject is now always on its own, with the student's own aim. The rest of this decision (⭐ test/viva flags, no nagging) stands.

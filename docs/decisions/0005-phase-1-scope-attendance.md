# 0005 — Phase 1 scope: attendance & classes only

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

The vision's first rollout draft proposed an MVP of attendance + expenses + a general "Kya Karu?" chat. The founder chose to narrow Phase 1 to the single most frequent hosteler dilemma: **whether to go to class**, given a minimum attendance requirement (e.g. 75% or 60%) needed to sit exams.

## Options considered

### Option A — Broad MVP (attendance + expenses + general chat)
- Pros: shows the "complete companion" idea early.
- Cons: three half-done features; slower to launch; harder to make any one of them excellent.

### Option B — Attendance & classes only, done deeply
- Pros: one daily-use habit (marking classes) that brings students back every day; clear, testable maths; a focused agent that is easier to evaluate; strong word-of-mouth ("this app tells me exactly how many classes I can bunk").
- Cons: the wider vision is not visible yet.

## Decision

**Option B.** Phase 1 = timetable setup (table editor + photo upload), holidays, daily marking with statuses (attended / missed / cancelled incl. "went but it didn't happen" / excused / extra), exact attendance maths, go/skip suggestions, leave planner, graphs, and a conversational attendance assistant (English + Hinglish). Full spec: [`docs/phases/phase-1-attendance.md`](../phases/phase-1-attendance.md).

## Consequences

- Expenses move to Phase 2.
- The first agent built is the **attendance agent**; the general orchestrator comes later, when there are more domains to route between.
- Phase 1 needs **image understanding** (timetable/holiday photos → structured table), so it also needs a review-before-save UI.
- `packages/core` starts with the attendance maths and must be fully unit-tested before the UI relies on it.

# 0006 — Add exam & trip-home predictor to Phase 1

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

After Phase 1 was scoped to attendance & classes ([ADR 0005](0005-phase-1-scope-attendance.md)), the founder added a closely related dilemma: students want to know **when exams will end, when they can go home, and when to book tickets**, well before the official exam schedule is published. Seniors' and past years' exam schedules, plus the student's own past records, give a usable basis for prediction.

## Options considered

### Option A — Defer to a later "hostel life / travel" phase
- Pros: keeps Phase 1 smaller.
- Cons: separates it from the data it depends on (semester dates, last teaching day, safe skips), which Phase 1 already collects.

### Option B — Include it in Phase 1 (chosen by the founder)
- Pros: reuses Phase 1's photo-extraction pipeline and calendar maths; a very visible, word-of-mouth-worthy feature ("it told me to book tickets 2 months early and I got a confirmed seat"); connects attendance to the trip home ("skip the last 2 days safely, leave before the rush").
- Cons: more Phase 1 work; predictions can be wrong, so they need careful wording.

### Prediction method
- **Rules + simple statistics over past schedules** (chosen for the first version): transparent, works with 1–3 past schedules, easy to explain and test.
- Machine-learning model: needs far more data than we will have early. Revisit if crowdsourced schedules grow large.

## Decision

Include the **exam schedule & trip-home predictor** in Phase 1, as specified in [phase-1-attendance.md §4.9](../phases/phase-1-attendance.md#49-exam-schedule--trip-home-predictor). Predictions are always shown as **date ranges with a confidence level**; the official schedule overrides them. KYA KARU reminds the student when to book but **does not book tickets** itself.

## Consequences

- `packages/core` gains date-pattern logic (offsets, gap patterns, ranges) with unit tests.
- The photo-extraction agent handles three document types: timetable, holiday calendar and exam schedule.
- Transport booking windows are stored as configuration, not hard-coded, because rules change.
- Crowdsourcing seniors' schedules per college/course is an open question: it would greatly improve accuracy but needs a college/course directory and moderation.

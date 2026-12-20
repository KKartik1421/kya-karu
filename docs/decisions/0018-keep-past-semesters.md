# 0018 — Keep past semesters on the device

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder (keep them, for a year graph); Claude (how)

## Context

The semester graph could only show the current semester. The founder wants a year view, which needs past semesters. The Phase 1 spec listed this as an open question ("keep multiple semesters in Phase 1, or only the current one?"). Past semesters also feed the exam & trip-home predictor (spec §4.9: "the student's own past records").

## Options considered

- **Current semester only:** simplest, but no year view and no history for the predictor.
- **Keep only final numbers per past semester:** small, but loses the line over time and the dates the predictor needs.
- **Keep a full copy of each finished semester (chosen), plus hand-entered past semesters:** the graphs recompute exactly as they were; students who start using the app mid-degree can still add earlier semesters from their college portal numbers.

## Decision

- **"Start a new semester"** moves the current semester (settings, subjects, period timings, timetable, college dates, holiday switches, marks) into a `history` list in the same device storage document (ADR 0017), then clears subjects, timetable, college dates and marks. Period timings, holiday switches and the ideal rate carry over. The student can choose to keep subjects and timetable too.
- **Hand-entered past semesters** hold only name, dates, minimum, classes attended and classes held.
- Past semesters can be renamed, opened (their graph, read-only) and deleted (with a confirmation).
- The graph gets **Year** (last 12 months) and **All** (every semester) views: one line per semester on a shared timeline, and a bar per semester against the minimum and the ideal.

## Consequences

- Storage grows by one semester's marks per semester (tens of KB), well within localStorage limits for a degree. Sync (Dexie + Supabase) will move the same structure.
- Hand-entered semesters show as bars only (no daily line).

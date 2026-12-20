# 0014 — India-first academic calendar: built-in national holiday list, college calendar overrides

**Status:** Accepted; the data source (points 2–3) is superseded by [ADR 0016](0016-holidays-from-indian-calendar.md)
**Date:** 2026-12-19
**Deciders:** Project founder (India first; use national + festival holidays; students feed their own academic calendar); Claude (data source and design)

## Context

Attendance numbers depend on how many real teaching days are left. In India that depends on national holidays, state festivals (which vary a lot), weekly offs (Sunday, and Saturdays that differ by college), exam weeks and each college's own academic calendar. The founder asked to focus on India first and use the national and festival holidays.

## Options considered

### Option A — A third-party holiday library or API (e.g. `date-holidays`, Calendarific)
- Pros: no data work for us.
- Cons: India coverage unclear or paid; festival dates (Holi, Diwali, Id) are lunar and differ from library rules; adds a dependency to a supply chain that had recent npm compromises; doesn't know colleges anyway.

### Option B — Google's public "Holidays in India" calendar
- Pros: maintained by Google.
- Cons: needs an API key and network at runtime; mixes observances with real holidays; not the official list offices and colleges follow.

### Option C — Ship the Government of India's official gazetted list as data, college calendar overrides it (chosen)
- Pros: the official source colleges actually start from; small (about 17 dates a year); works offline; no dependency; easy to review.
- Cons: someone must add the new list every year (DoPT publishes it around July for the next year) and state lists need curating.

## Decision

1. **Layers, later wins:** national gazetted list (built in) → state/optional festivals (suggestions the student ticks) → the college's academic calendar (uploaded, AI-extracted, student-reviewed) → manual changes.
2. **National data** lives in `packages/core/src/calendar/data/` as one file per year, sourced from the DoPT office memorandum, with the source and a `verified` flag. Moon-sighting festivals are marked `mayShift`.
3. **2027 data** comes from DoPT O.M. F.No. 12/2/2023-JCA dated 16 July 2026, as reproduced by two independent secondary sources that agree on all 17 dates. The official PDF could not be fetched, so it is marked `verified: false` until checked against dopt.gov.in.
4. **Calendar rules in core:** Sunday off; Saturday rule (all working / all off / 2nd & 4th off / 1st & 3rd off); holidays and exam periods remove days; declared working days add them back (optionally following another weekday's timetable).
5. **All day counting is pure code in `packages/core`**, tested, and uses calendar dates only (no time zones), so a day never shifts because of the phone's clock settings.

## Consequences

- A yearly task: add next year's list when DoPT publishes it (around July). Recorded in the workflows doc.
- State lists are curated gradually, starting with the states where early users study.
- Until a student uploads their college calendar, the app labels its numbers as based on the national list.

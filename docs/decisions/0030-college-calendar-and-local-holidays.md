# 0030: College calendar upload and local holidays asked again

**Status:** Accepted
**Date:** 2026-12-19
**Builds on:** [0014](0014-india-holiday-calendar.md) / [0016](0016-holidays-from-indian-calendar.md) (government holidays built in), [0025](0025-photo-reader-chain-own-keys-files.md) (photo readers, own keys, free files), [0029](0029-exam-trip-predictor-design.md) (same pattern for exam schedules)

## Context

Phase 1 spec §4.2 lists the college's academic calendar as the most important calendar source, after the national list that's already built in. The founder added: colleges follow the official government calendar, so the upload is for what's special to the college, and it should work like the timetable upload (photo, Excel, PDF, CSV, Word, own API key). And: some state-government colleges have **local holidays** that are on no list; once a student marks one, from the next year Bunty should ask "is it a local holiday today?" and the student answers yes or no.

## Decision

1. **Upload screen at `/attendance/setup/calendar/import`**, linked from the calendar screen. Four ways in:
   - **Photo**: the existing photo reader with a third document type, `doc: "calendar"` (`ExtractedCalendar`: entries with from/to/kind/name/follows, plus semester start and last teaching day). Same reader chain, own keys and free-photo count. The prompt tells the AI to skip events that don't stop classes.
   - **Excel / Word / CSV / PDF and pasted text**: read on the phone with no AI (`lib/college-calendar.ts`). Every line or row with a date becomes an entry; ranges like "20-24 Oct", "14 Sep to 19 Sep" or two full dates are understood; words decide the kind (exam words → exams, break/vacation → vacation, holiday and festival names → holiday, "working day … Monday's timetable" → extra working day that runs Monday's timetable). Lines that are only events (fee payment, registration) are kept but **switched off**.
   - Dates printed without a year are placed in the year that puts them nearest the semester (a spring semester's "25 Dec" is last December).
2. **Nothing is saved until the student checks it.** The Check-it list shows each date with a switch and a ✎ editor; dates already saved and dates far outside the semester start switched off. If the calendar gives different semester dates, the student can update them with one switch (this also replaces a rough "2nd week of July" end date).
3. **Local holidays:** any holiday can be marked 📌 local (calendar day sheet, the entry editor, or by voice: "25 ko local holiday hai"). `localHolidayAsks` in core finds local holidays from earlier years whose date comes round in the next 7 days and falls on a class day. Today shows a card: "Is Tue, 22/12 ‘Shaheed Mela’ again?" **Yes** adds this year's day as a local holiday (so it's asked again next year); **No** leaves classes as usual. The answer is remembered (`localAsked`), so it's asked once per year.
4. Same month and day each year; 29 Feb becomes 28 Feb. Lunar-dated local festivals can move: that's why the question starts a week early and the student can still change the date.

## Options considered

| Option | Why not |
|---|---|
| AI for every upload | Typed calendars (Excel, Word, PDF, WhatsApp text) are easy to read on the phone, for free and offline. |
| Save extracted dates straight away | One misread date changes safe bunks for the whole semester; the founder asked for a confirm step for the timetable, and the same applies here. |
| Drop event lines entirely | Some colleges do cancel classes for a fest or exam registration; showing them switched off lets the student decide. |
| Mark local holidays every year automatically | Local holidays move or get dropped; asking costs one tap and keeps the numbers honest. |
| Ask only on the day itself | Too late to plan a trip home; a week's notice is more useful. |

## Consequences

- The photo path for calendars has not yet been tried on a real calendar photo.
- Local-holiday answers live on the device like everything else (ADR 0017) until sign-in and sync exist.

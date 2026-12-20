# 0041 — Setup review: degree, subject targets, timetable by subject, a year calendar, day changes on Today

**Status:** Accepted
**Date:** 2026-12-20

## Context

The founder went through the four setup steps as a first-time student and listed what each one should ask. Some of it existed already; the rest was missing or in the wrong place:

- The semester step never asked which degree, which semester or how many semesters in total.
- Subjects had no teacher and no per-subject target.
- The timetable was built day by day. Students think subject by subject ("DBMS is Mon, Wed, Fri").
- The calendar showed one month and a long semester-wide holiday list with "Days off / More / All" filters. "Your dates" sat below the calendar, and "Add date" offered holiday, exams, vacation and working day, which mixed college dates with the student's own plans.
- Changing a single day (the college shut, a Saturday got a class, a workshop) needed a trip into setup.

## Decision

1. **Semester:** asks the degree (chips for common Indian degrees, or "Other"), branch (optional), the semester you're in and the total in the degree. The semester name is made from these ("Sem 4 · B.Tech CSE"). The degree is stored once at the top level (`AppData.degree`) and kept when a new semester starts, so it is never asked twice. Dates, college minimum, own target, Saturdays and emergency bunks stay as they were.
2. **Subjects:** each subject can have a **teacher** and its **own target** (60–90% chips or any number). A subject's own target beats the overall one. Bunty's phrases understand teacher names ("Sharma sir ki class nahi hui").
3. **Timetable:** a new default tab, **By subject**. Each subject shows Mon–Sat chips; ticking a day adds the class in that day's first free period, tapping its time changes it, and unticking stops it from today (past marks stay). "By day" and "Periods" remain.
4. **Holidays & calendar**, top to bottom:
   - working-days summary;
   - **Your dates first**, with two big choices: **Upload your calendar** or **Do it myself**;
   - the calendar, as one **Month** or the whole **Year** (12 mini months, holidays outside the semester shown faded);
   - below it, **that month's holidays** (or **This week**), national and festival ones with their on/off switch, plus the student's own dates. The "Days off / More / All" filter is gone.
5. **Do it myself / Add date** offers only: **My day off** (stored as a planned leave, so classes still count as bunks), **Local holiday**, **Exams**, **Semester break** (with 1–8 week length chips). A college holiday or an extra working day is set by tapping that day in the calendar.
6. **Today** handles one-off days, and each can be changed back with **Wapas badlo / Change back**:
   - a day with no classes: **"Aaj class hui thi?"** → pick whose timetable ran (Mon–Sat);
   - a class day: **Chhutti thi / Holiday** (the whole day off) and, for today or past days, **Workshop / duty** (all classes marked excused).
   These are stored as one-day `today-…` calendar entries with `source: 'manual'`, which beats every other source.

## Options considered

- **Keep the day-by-day timetable as the default.** Rejected: students know their subjects first, and "DBMS 3 days a week" is quicker as ticks.
- **Put working days back into "Add date".** Rejected: the founder wants extra class days handled where they happen, on Today, and from the calendar's day sheet for planned ones.
- **A separate "my day off" calendar entry kind.** Rejected: a day off is not a college holiday (classes still happen and count), so it reuses the leave planner's trips, which already do the maths.

## Consequences

- Degree and semester number are available for later features (career guidance, the semester history).
- Per-subject targets change the go/skip suggestions for that subject only.
- No data migration needed: all new fields are optional.

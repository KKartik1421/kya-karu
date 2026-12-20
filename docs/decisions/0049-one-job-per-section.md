# 0049 — One job per section: one home for every date, trips analysed in one place

**Status:** Accepted
**Date:** 2026-12-20

## Context

The founder found the same job done in several places, which made the app confusing:

- Trips and days off could be added in Holidays & calendar **and** in the leave planner.
- Exam dates could be entered in Holidays & calendar, on Exams & trip home ("This sem" schedule) **and** on Dates & target.
- Ticket booking lived on Exams & trip home, separate from the trip it was for.
- "All semesters" was both a tab on the semester graph and a screen (My semesters).
- Tile names didn't say what each section does.

Their rule: *"Each section should be dedicated to a particular task… Every functionality should be named precisely what it does, and below should be written what actually it does."* Their final flow (verbatim in spirit):

1. Everything is asked at setup. A student won't know exact exam dates or trips then, but can guess **how many papers, which month, around which week**.
2. Exact exam dates, when they come, are changed in **Dates & target**; the exam timetable then shows in **Timetable**.
3. Exams count as days off (no attendance), so they show in **Holidays** too. Trips, including "going home after mid-sems", are planned in **Holidays**.
4. **Leave analysis** tells you whether a trip's dates are right, and is where seniors' / past exam schedules are uploaded so Bunty can predict when exams end.
5. **My semesters** is the full archive: every semester's report, sheet, graphs and holidays.

When asked, the founder chose "one section" for dates: Dates & target is the only place to set them.

## Decision

Each section does one job, says it in its name, and has a line under the name saying what it does:

| Section | Its one job | Not here any more |
|---|---|---|
| 🎯 **Dates & target** | Semester dates, **exam dates**, attendance targets. Exams: *Roughly* (month + week + how long + **how many papers**), *Start–end* (+ papers), or *Each paper*. Bunty compares yours with his guess ("Yours is 7 days later. Your dates win."). Also asked during setup (step 1). Lists holidays and trips coming up, read-only, with links. | — |
| 🗓️ **Holidays & trips** | Holidays, local holidays, semester breaks, **trips and days off**. Exams are listed as "no classes" days (read-only, "Exam dates" opens Dates & target). "Going home after mid-sems / end-sems?" rows and quick picks add a trip **tied to the exams** (`afterExam`), which moves when the exam dates change and keeps its length. | Adding or editing exams |
| 🧳 **Leave analysis** | Analyses the trips from Holidays & trips: verdict, every subject before/after, **better dates** (the same trip moved up to two weeks, then the smallest cut that helps; tap to try, "Move my trip to these dates"), going-anyway plan, **ticket plan** per trip (train/bus booking day, Tatkal, trip back), **"When can I leave after exams?"** (your exam dates first, Bunty's guess otherwise), and the way into **Seniors' & past date sheets**. | Creating trips (it links to Holidays & trips) |
| 🔮 **Seniors' date sheets** (`/attendance/exams`, reached from Leave analysis and the exam sheet) | Collect seniors' and your own past date sheets (photo, file, paste, form) so Bunty can guess exam dates. | The "Exams & trip home" tile, "This sem (official)" schedules, the ticket card, prep card |
| ⏰ **Timetable** | Classes, plus a new **📝 Exams** tab: the mid-sem and end-sem timetables, read-only, each paper on its own row. | The separate "Photo or file" tile (the button is on the timetable) |
| 🎓 **My semesters** | Every semester: cards, whole-college %, "your journey" graphs and a **report** for any semester (subjects, attendance sheet). | The graph's "All sems · report" tab (`?range=all` now opens My semesters) |
| 📈 Semester graph | This semester (or one past semester): 30 days / Semester. | — |

Ticket booking is worked out **per trip** (`lib/trips.ts`): Today's booking card, booking reminders, Bunty's "ticket kab book karu?" answer and the calendar file's booking alarms all come from the next trip that needs a ticket (sick days don't). A guess alone never pings.

## Options considered

1. **Tabs inside one "Dates" section** (semester / holidays / exams). Rejected after the founder's clarification: holidays and trips are a different job from targets and exam dates, and students look for them by name.
2. **Keep Exams & trip home as its own section.** Rejected: its three jobs (exam dates, guess, tickets) each already had a better home (Dates & target, Leave analysis, the trip itself). Only the date-sheet upload had no other home, so it stays as a page reached from Leave analysis.
3. **Let Leave analysis create trips.** Rejected: two places to add the same thing is exactly the confusion being removed. It tries other dates (preview) and can move a saved trip, but adding opens Holidays & trips.
4. **Ticket plan from Bunty's exam guess (as before).** Rejected: a student may not go home after exams at all ("what if I don't want to go home after midterms?"). Booking now follows a trip the student actually planned.

## Consequences

- One place to change each date; every other screen reads it. Less to explain, fewer stale copies.
- A student who never adds a trip gets no booking reminders. The "Going home after end-sems?" row in Holidays & trips is the nudge.
- Older `official` schedules saved on Exams & trip home still count (they're hidden from its list); an exam period set in Dates & target with exact dates overrides them.
- Tests: chat, reminders and calendar-file tests now use a saved trip; a new test covers paper counts and date sheets becoming official.

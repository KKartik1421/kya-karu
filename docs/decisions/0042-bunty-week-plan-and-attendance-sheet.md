# 0042 — Bunty's week plan, "followed Bunty?", extra classes, rough exam dates, the attendance sheet

**Status:** Accepted
**Date:** 2026-12-20

## Context

Reviewing Phase 1, the founder couldn't find Bunty's main job: telling them, ahead of time, which classes they can bunk and which they shouldn't miss. The day planner existed, but it only shows on a day that still has unmarked classes, so on a Sunday there was nothing. They also asked for:

- a record of what Bunty suggested and whether they followed it, with every number updating the moment a class is marked;
- a single extra class (one subject, 2 hours) on a day off, not a whole day's timetable;
- rough exam dates ("2nd week of March");
- on the semester graph, an ideal pace next to the current pace, and an "attendance sheet" in place of the confusing running-total table ("117 of 171").

## Decision

1. **Bunty's plan · this week** on Today (core `recommendDays`): the next 7 days, each class with 🟢 can skip / 🟡 your call / 🔴 must go. A class Bunty says to skip on Monday counts against the same subject on Tuesday. Saved trips are already counted as bunks. Under it, **every subject**: % now, bunks left, and classes to attend out of those left, till semester end. Tapping a day opens it.
2. **Every unmarked class** on Today shows Bunty's suggestion. When it's marked, the suggestion is saved (`AppData.advice`) and the class shows what Bunty said and what you did ("Bunty: can skip · tu phir bhi gaya, woh bunk baad ke liye bacha 💪", "Bunty: must go · tune bunk kiya ⚠"). Everything (plan, bunks, graphs, sheet) is recomputed from the marks, so it updates the moment you tap.
3. **Extra class** (`AppData.extraClasses`): on any day, "Ek extra class thi": pick the subject, start time, 1–3 hours and how many classes it counts as. It joins that day's sessions (`date|extra-<id>`) and counts like any class; it can be removed. "Aaj class hui thi?" (a whole day's timetable) stays for full days.
4. **Rough dates** for exams and semester breaks: "Roughly" picks a month, a week (1st–4th, last) and a length in weeks; the entry keeps `roughStart` and shows "~ 3rd week of Feb · about 2 weeks".
5. **Semester graph:** an **ideal pace** line (from today to the target at the end of the semester) next to "at this pace" and "go to every class"; on the weekly bars, dashed ghost bars show the weekly rate needed from now (Bunty's plan); Bunty's note now gives the pace, what's needed and the bunks left.
6. **Attendance sheet** replaces the semester's table: subjects × days, Week or Month, with ‹ › to go back. Cells: ✓ went, ✗ bunked, 1/2 went to some, ⊘ no class, ✚ leave, ? not marked, ○ coming up; a dot marks "went when Bunty said skip" or "bunked a must-go". Each row ends with that week's / month's count and the subject's % till now; the bottom row gives each day's count ("3/4"); the month view adds each week's %.

## Options considered

- **Show the day planner on every day.** Rejected: one day at a time doesn't answer "how many can I bunk this week".
- **Recompute what Bunty "would have said" for past classes.** Rejected: suggestions depend on the numbers at that moment, so the one shown is saved when the class is marked.
- **Keep the running-total table.** Rejected: totals across subjects ("117/171") don't mean much to a student; the college counts each subject.

## Consequences

- Attending a class Bunty said you could skip doesn't add a bunk on paper (the plan already counted it as available); it keeps the bunk you would have used. The note says so.
- New optional fields (`extraClasses`, `advice`, `roughStart`); no migration.
- Voice/chat marking doesn't record Bunty's suggestion yet.

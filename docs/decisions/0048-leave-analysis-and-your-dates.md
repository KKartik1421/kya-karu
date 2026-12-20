# 0048 — Leave analysis, trips in the calendar, and all your dates in one place

**Status:** Accepted
**Date:** 2026-12-20

## Context

While checking the Exams & trip home flow, the founder asked:

1. Does the exam predictor use everything it has: the rough exam dates from setup plus seniors' and the student's own past schedules?
2. Trips and days off can already be added in Holidays & calendar, so the leave planner should become a **leave analysis**: it tells you whether a saved trip is OK, what it does, and, "if I insist or tickets are already booked, what should I follow next?". Trips should show in Bunty's workspace with a **Learn more** that opens the detailed analysis.
3. The "rough guess" bar on Exams & trip home was unreadable: blue and green blocks, no dates.
4. (Mid-way) **Dates & target** should show every date that's the student's own: semester, exams (entered, else predicted), the predicted day to go home, trips, and let them change any of them.

## Decision

**Exam predictor inputs.** It already merged saved schedules (seniors', own, official), exam periods kept from past semesters, and this semester's calendar exam ranges. One fix: a **rough** exam range from setup ("3rd week of Feb, about 2 weeks") used to count as official dates and so replaced the prediction. It now counts as one more clue (`source: 'own'`, anchored to this semester) next to seniors' and past schedules. Exact dates still count as official.

**Trips live in the calendar.** "My day off" became **Trip / day off**, with quick picks for what it's for (🏠 Going home, 🎒 Trip, ⛰️ Hiking, 🎉 Wedding / function, 🏆 Fest / event, 🤒 Sick) or any name. It is still stored as a planned leave (`data.leaves`), so Today, Bunty's plan, the graphs and the calendar file all plan around it, as before.

**Leave planner → Leave analysis** (same route, `/attendance/leave`, `?trip=<id>` opens one trip, `?from&to` a what-if):
- Top: **Add a trip or day off** (to the calendar), then your trips; tap one to analyse it. With none, it opens on the next trip coming up.
- The analysis: Bunty's verdict, classes and class days missed, overall before → after, every subject before → after with its status, and classes day by day.
- New **"Tickets booked? Going anyway?"** card, built from the same maths:
  - ⚠️ **Exam clash:** if the trip overlaps exams (entered, or Bunty's guess), say so. A guess means "keep the ticket cancellable"; real dates mean "move the trip".
  - ✂️ **The smallest fix:** come back *n* days earlier or leave *n* days later, whichever first makes the verdict better.
  - 🎯 **Before you leave:** classes of the hit subjects still ahead before the trip; attend all of them.
  - 📚 **After you're back:** for each hit subject, how many of the remaining classes to attend (and the rate) to finish at the target, and how many in a row to get back above it; or 🚨 if it can't be reached, talk to the teacher.
  - 📝 **Approved leave:** mark it as Leave if the college accepts it (only when the semester treats leave as excused).
- "What if? Try any dates" and "How many days can I take off?" stay as secondary checks. Saving a what-if adds it to the calendar.
- On phones the analysis comes right after the trips; on wide screens it is pinned on the right.

**Bunty's workspace** lists up to three trips coming up ("Aane wala") with dates, days to go and classes missed, each with **Learn more →** to its analysis. The closed button adds "🏠 in N din" when a trip is within three weeks. When the next 7 days have no classes because of a trip, the headline says so instead of "Aaram kar".

**Exam timeline.** The bar became a dated step list: semester anchor → first paper → last paper → go home → back for classes. Each step shows its date (or "likely between" range), how far away it is, and a **Today** marker sits in the right place.

**Dates & target** (the semester screen when editing) opens with a **Your dates** panel:
- classes from / last class (with days to go); tapping jumps to the fields below;
- exams the student entered (rough ones tagged), else **Bunty's guess** with **Add dates**;
- **Go home after exams** (predicted, or the day after the last paper) → Tickets;
- trips (→ Change, Analyse), semester breaks and local holidays (→ Change);
- **+ Trip / day off**, **+ Exams**, **+ Break**.

Nothing is stored twice: rows open Holidays & calendar's editor through deep links (`?edit=<id>`, `?add=<kind>&from&to`, `&ret=1` returns to Dates & target after saving).

## Rejected

- **Scrapping the leave page.** The calendar can hold a trip but can't explain it; the analysis and the going-anyway plan are what make trips useful.
- **A second editor for dates on Dates & target.** Two editors for the same data drift apart; deep links reuse the one calendar editor.
- **Treating rough exam dates as official.** That hid the seniors' and past schedules the student uploaded, which are better evidence than a rough guess.
- **A trip "type" field in storage.** The emoji at the start of the name carries it, so old trips keep working and no migration is needed.

## Consequences

- Trips have one home (the calendar) and one explanation (Leave analysis), linked both ways and from Bunty's workspace and Dates & target.
- The exam clash check uses Bunty's guess, so it can warn about a clash that won't happen; it says it's a guess and suggests a cancellable ticket.
- The going-anyway tips are computed on the phone for each trip; the "smallest fix" search tries at most the trip's length in days.

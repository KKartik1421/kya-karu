# 0029: How the exam & trip-home predictor works

**Status:** Accepted
**Date:** 2026-12-19
**Builds on:** [0006](0006-exam-trip-predictor-in-phase-1.md) (the feature), [0025](0025-photo-reader-chain-own-keys-files.md) (photo readers and own keys), [0007](0007-personal-first-social-in-v2.md) (personal first)

## Context

Spec §4.9 asks for exam dates, the best day to go home and when to book tickets, predicted from seniors' and past schedules before the official date sheet is out. The founder added two points while it was being built: schedules come in the same ways as timetables (photo, Excel, Word, PDF), **or the student just tells Bunty quickly**: mid-sem or end-sem, start and end date, how many subjects, the usual gap between papers. And: **it is only a prediction; colleges sometimes do unexpected things.**

## Decision

1. **Line each past schedule up against its own semester.** End-sems against that semester's last class day; mid-sems against the day classes started. Measure: days from the anchor to the first paper, how long exams ran, gaps between papers, papers, and (if known) the vacation before classes restarted. Apply the same numbers to this semester. Rules and simple statistics in `packages/core/src/calendar/exams.ts`, tested; no AI in the maths.
2. **Always a window with a confidence level, never a single date.** One schedule: ±3 days and "Early guess"; two: ±1; three or more that agree within 6 days: "Good guess". Every predicted screen and chat answer says it's only a prediction and to keep tickets cancellable.
3. **Official dates win.** A schedule marked "This sem (official)", or an exam range the student puts in this semester's calendar, replaces the prediction, and the app shows how many days the prediction was off. When the semester ends, its official schedule becomes the student's own past record automatically; past semesters' calendar exam ranges count too.
4. **Four ways in, three of them free:**
   - **Quick form** ("just tell Bunty"): mid/end, first and last paper, number of papers, days off between papers.
   - **Paste** a WhatsApp message: each line with a date becomes a paper, read on the phone.
   - **Excel, Word, CSV, PDF**: read on the phone; the file reader now looks for date columns as well as timetable days.
   - **Photo**: the timetable photo reader gained a second document type (`doc: "exams"`), same reader chain, same own-key rules and free-photo count. A year the schedule doesn't print comes back as 0000 and is filled from the semester.
5. **Booking rules are settings, not code paths.** `BOOKING_RULES` in core: train 60 days ahead at 8 AM, Tatkal the day before (10 AM AC / 11 AM non-AC), checked 2026-12-19; bus about 30 days. The trip home is booked for the day after the **latest** likely last paper, so the ticket never clashes with an exam. KYA KARU never books tickets.
6. **Prep leave and leaving early** reuse the leave planner's maths: if the last 1–3 class days can be skipped safely, Bunty says so.
7. **Seniors' subjects are not matched to the student's.** The likely order is shown "if it goes like last time", with the seniors' names. Matching adds work for little gain, because colleges reshuffle the order every year.

## Options considered

| Option | Why not |
|---|---|
| Machine-learning model | Far too little data per college; rules are explainable and testable (as ADR 0006 said). |
| One exact predicted date | Promises a precision we don't have; students would book non-refundable tickets on it. |
| AI for every way in | Pasted text and table files are easy to read on the phone, for free and offline. |
| Booking for the earliest likely travel day | Risks a ticket during an exam if the schedule slips; the latest day plus a cancellable ticket is safer. |
| Hard-coding the 60-day rule | Railway rules changed in 2024 and can change again; a setting with a "checked" date is easy to update. |

## Consequences

- Students should enter at least one past schedule; with none, the screen asks for one (and Bunty's chat does too).
- The railway rule must be re-checked now and then (listed in the workflows doc).
- Sharing seniors' schedules across a college stays a Version 2 idea (ADR 0007).

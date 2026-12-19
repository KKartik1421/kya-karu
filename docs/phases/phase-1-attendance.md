# Phase 1: Attendance & Classes

**Status:** Spec draft v0.1 · **Last updated:** 2026-12-19 · **Scope decision:** [ADR 0005](../decisions/0005-phase-1-scope-attendance.md)

> Phase 1 focuses entirely on one daily dilemma: **"Should I go to class today?"**
> The student sets up their routine once, marks classes in a tap, and gets clear numbers, graphs and a friendly assistant that tells them when they can skip and when they must go.

---

## 1. The problem

Every college sets a minimum attendance a student needs to be allowed to sit exams (commonly **75%**, sometimes **60%** or another value; sometimes per subject, sometimes overall). Between semester start and end, after removing holidays, there are only so many classes. A hosteler constantly wonders:

- What is my attendance right now, per subject?
- Can I skip today? Which classes can I skip, and which must I attend?
- How many more classes can I miss this semester and still be safe?
- I'm below the limit: how many classes in a row do I need to attend to recover?
- I want to go home for 4 days: what happens to my attendance?
- I went to class but the teacher didn't come. Does that count?
- When will exams end? When can I go home, and when should I book my ticket?

## 2. Phase 1 goals

1. A student can set up their semester and timetable in **under 5 minutes** (typing it in a table *or* uploading a photo).
2. Marking a day takes **under 10 seconds**.
3. Every number shown (current %, safe skips, recovery classes) is **exact and explainable**.
4. The student gets a clear **go / can skip / must go** suggestion for every class, every day.
5. The assistant feels like **talking to a friend** who knows their attendance perfectly.

## 3. Core concepts

| Concept | Meaning |
|---|---|
| **Semester** | Start date, end date (last teaching day), exam start date. |
| **Attendance rule** | Minimum % (e.g. 75, 60), applied **per subject**, **overall**, or **both**. A subject can override the default (e.g. labs need 80%). |
| **Subject** | Name, optional code, type (theory / lab / tutorial), optional own minimum %. |
| **Timetable slot** | A repeating weekly class: weekday, start–end time, subject, room, **weight** (how many attendance units it counts as; e.g. a 3-hour lab may count as 3). |
| **Holiday** | A date or date range with no classes (official holidays, festival breaks, mid-sem break). Can also be one-off ("college closed due to rain"). |
| **Class session** | One actual occurrence of a slot on a date, generated from the timetable minus holidays. Extra classes can be added manually. |
| **Session status** | See below. |
| **Official snapshot** | The attendance number the college portal/teacher shows. The student can enter it to correct drift between our count and the official one. |

### Session statuses

| Status | Counts toward "held"? | Counts toward "attended"? | Example |
|---|---|---|---|
| ✅ **Attended** | Yes | Yes | Went, attendance taken. |
| ❌ **Missed** | Yes | No | Skipped / bunked / was sick. |
| 🚫 **Cancelled** | No | No | Class didn't happen (teacher absent, event). Optional flag **"I went but it didn't happen"**, so the assistant can learn which classes are often cancelled. |
| 🩺 **Excused** | Configurable | Configurable | Medical / duty leave, if the college counts it. |
| ➕ **Extra** | Yes | If attended | Extra class added outside the timetable. |
| ⏳ **Unmarked** | Not yet | — | Past session not marked yet; the app nudges the student. |

## 4. Features

### 4.1 Onboarding
- Semester dates, attendance rule (default 75%, editable), per-subject or overall.
- Option: "I'm starting mid-semester": enter current attended / held per subject so the numbers start correct.

### 4.2 Timetable setup: three ways
1. **Table editor:** a weekly grid (days × time slots); tap a cell to add a subject. Works well on a phone.
2. **Photo / PDF upload:** student uploads a photo of the printed routine or a screenshot; AI reads it and fills the table. The student **always reviews and confirms** before saving (AI output is a draft, never saved silently).
3. **Share to KYA KARU:** on Android, the installed app appears in the phone's share menu, so a routine photo received on WhatsApp goes straight into the upload flow. (Web Share Target; iPhone users use normal upload.)

*"Join your class's timetable" (shared with classmates) is a Version 2 social feature ([ADR 0007](../decisions/0007-personal-first-social-in-v2.md)). In Version 1, students share photos with each other on WhatsApp and each uploads their own.*

The holiday list works the same way: add manually, or upload the holiday calendar photo/PDF for extraction.

### 4.3 Daily marking
- **Today screen:** today's classes in order, each with one-tap ✅ / ❌ / 🚫.
- "Attended all" shortcut; mark yesterday/any past day.
- Evening reminder (web push) if today is unmarked.
- Mark a whole day as a holiday ("college closed today").

### 4.4 The numbers (computed in `packages/core`, never by AI)

For a subject (or overall) with:
- `A` = units attended so far
- `H` = units held so far (attended + missed + extra; cancelled excluded)
- `R` = units remaining, from today to the semester end, after holidays
- `p` = minimum fraction (0.75 for 75%)

| Metric | Formula |
|---|---|
| Current % | `A / H` |
| Best possible % at semester end | `(A + R) / (H + R)` |
| **Safe skips left** (can still miss and stay ≥ p at the end) | `max(0, floor(A + R − p·(H + R)))` |
| **Classes needed to recover** (attend in a row to get back to p now) | `ceil((p·H − A) / (1 − p))`, when below p |
| **Is recovery still possible?** | Best possible % ≥ p |
| Skip-impact simulation | Recompute all of the above with chosen future sessions set to Missed |

Compute with integer maths (minimum stored as a whole percent, e.g. `75`, so `100·A ≥ 75·H`) to avoid floating-point off-by-one errors at the boundary.

Edge cases to handle: `H = 0` at semester start, weight > 1, excused sessions, overall vs per-subject rules both enabled, semester end moved, timetable changed mid-semester (old sessions keep their history).

### 4.5 Suggestions: "Go / Can skip / Must go"
For each class today (and for the coming days), with a one-line reason:

- 🔴 **Must go:** subject is below or near the minimum, or safe skips = 0, or the student flagged this class as important (test, viva, assignment submission).
- 🟡 **Your call:** a skip is safe but uses up a limited buffer.
- 🟢 **Can skip:** comfortable buffer even after this skip.

Suggestion rules (first version, refined with real use):
- Keep a **reserve** of skips for emergencies (default: 2 per subject, configurable), and don't suggest spending it.
- Prefer **whole-day** skips over single classes (no point going for one lecture), and say so when a day has only safe-to-skip classes.
- Note **long-weekend opportunities** (a holiday on Friday plus safe skips on Thursday).
- Warn when "can skip" today would make next week a "must go" for everything.
- Learn from "I went but it didn't happen" patterns ("this class has been cancelled 4 of the last 6 Fridays").

### 4.6 Bunk / leave planner
- "I want to go home from 20 to 24 Oct": shows every class in that range, the attendance after, and which subjects go red. Can save it as a **planned leave** so suggestions take it into account.
- "How many days can I take off this month?"

### 4.7 Visuals
| Graph | Shows |
|---|---|
| **Subject bars** | Current % per subject, with the minimum line; colour by status (safe / careful / danger). |
| **Safe-skips gauge** | Per subject: skips left before danger. The headline number. |
| **Trend line** | Attendance % over the semester, with the minimum line. |
| **Projection chart** | Where each subject ends if you attend everything vs. skip N more. |
| **Calendar heatmap** | Each day coloured by attended / missed / cancelled / holiday. |
| **Weekly timetable** | The routine grid, today highlighted. |

### 4.8 The attendance assistant ("talk to a friend")
A chat where the student talks naturally, **in English or Hinglish** ("kal jaun ya nahi?", "aaj DBMS hua hi nahi").

It can:
- Answer: "Can I skip tomorrow?", "Which subject is worst?", "How many classes can I miss in OS?"
- Plan: "Can I go home next Thursday–Monday?"
- **Take actions** from chat: "DBMS didn't happen today" → marks it Cancelled; "I attended everything today" → marks all. Actions that change data are shown back to the student to confirm.
- Explain the numbers in plain words, always using values from `core` (it never invents a percentage).

Tone: friendly, honest and direct, like a smart senior. It doesn't push bunking or lecture the student about it; it gives the real picture.

Agent design is documented in [`docs/agents/attendance-agent.md`](../agents/README.md) (to be written when built).

### 4.9 Exam schedule & trip-home predictor
*Added 2026-12-19 ([ADR 0006](../decisions/0006-exam-trip-predictor-in-phase-1.md)).*

**The dilemma:** "When do my exams end? When can I go home? When should I book my train ticket?" The official exam schedule usually comes out late, but by then tickets for popular dates are often already gone.

**Inputs**
- **Seniors' / past years' exam schedules:** photo, PDF or screenshot, extracted by AI into a table (subject, date, time) that the student reviews, the same way as the timetable upload. In Version 1 the student gets these from seniors personally (WhatsApp etc.) and uploads them to their own account; nothing is shared between students.
- **Past academic calendars** (semester end, vacation dates), if available.
- **The student's own past records:** previous semesters in the app (when classes ended, when exams ran, when they actually went home).
- **This semester's data:** last teaching day, holidays, safe skips left (from §4.4).
- The **official schedule**, once published, replaces the prediction.

**What it predicts** (as a date range with a confidence level, never one falsely precise date)
- Likely **exam start and end** dates.
- Likely **gaps between papers** (e.g. "usually 3–4 days between papers; going home in between is risky").
- Likely **vacation start**, i.e. the earliest realistic day to leave.
- **Best travel date** to go home, and the return date before the next semester.
- **Leave early?** If safe skips allow, it suggests skipping the last few class days to travel before the rush.

**How it predicts (first version: rules and statistics, not a black box)**
1. Line up each past schedule against its own semester: offset of exam start from last teaching day, exam duration, gap pattern, weekday patterns.
2. Map seniors' subjects to the student's subjects (by code or name; AI-assisted, student-confirmed).
3. Apply the pattern to this semester's dates. More past years → narrower range and higher confidence.
4. Prefer the student's own college history over general patterns.
5. AI explains the prediction in plain words; the date maths itself lives in `packages/core`.

**Ticket booking reminders**
- "Your likely travel date is 12–14 May. Booking for those dates opens on *X*": computed from the transport's **advance booking window** (kept configurable, since railway rules change; verify the current window when building).
- Reminders: when booking opens, a Tatkal-day reminder as a fallback, and a nudge to choose **flexible/cancellable** tickets while the prediction is uncertain.
- When the official schedule is published: "Official dates are out. Your predicted window was right/off by N days. Re-check your ticket."
- KYA KARU **does not book tickets** in Phase 1; it tells the student when and for which dates to book.

**Shown as:** an exam/trip timeline (predicted range shaded, official dates solid), plus a "Going home" card on the home screen with a countdown to booking day.

## 5. Data model (draft)

Version 1 data is private to each student. `college`, `course`, `year` are stored anyway so Version 2 can connect students without a migration.

```
Student (college, course, year) ─┬─ Semester ─┬─ AttendanceRule (min %, scope: subject | overall | both, reserve skips)
         │            ├─ Subject (name, code, type, minPercent?)
         │            ├─ TimetableSlot (weekday, start, end, subjectId, room, weight, validFrom, validTo)
         │            ├─ Holiday (from, to, name, source: manual | extracted)
         │            ├─ ClassSession (date, slotId?, subjectId, status, wentButCancelled, important, note)
         │            ├─ PlannedLeave (from, to, note)
         │            ├─ OfficialSnapshot (subjectId, attended, held, asOf)
         │            ├─ ExamSchedule (source: official | senior | past-year, academicYear, semesterRef, uploadedFile)
         │            │     └─ ExamEntry (subjectId?, rawSubjectName, date, startTime, endTime)
         │            ├─ ExamPrediction (examStartRange, examEndRange, vacationStartRange, confidence, basedOn[])
         │            └─ TripPlan (direction: home | return, predictedDateRange, bookingOpensOn, mode, booked, note)
         └─ ChatThread ── ChatMessage
```

`validFrom` / `validTo` on slots let the timetable change mid-semester without rewriting history.

## 6. Offline behaviour
- Marking, viewing numbers and graphs work **fully offline** (data in IndexedDB; `core` runs in the browser).
- Changes sync when back online.
- Photo upload and the chat assistant need a connection; the app says so clearly.

## 7. Out of scope for Phase 1
Expenses, food, resources, opportunities, career, hostel life, and wellbeing are later phases (see [vision §7](../01-vision.md#7-proposed-rollout-to-be-confirmed)).

## 8. Open questions
- Do most target colleges count attendance per subject, overall, or both? (Supporting all three is assumed.)
- Are labs usually counted with weight > 1? Is a default needed per college?
- Do colleges commonly allow medical/duty leave to count as attended?
- Should a student be able to keep **multiple semesters** (history) in Phase 1, or only the current one?
- ~~Class-shared timetables~~ and ~~crowdsourced seniors' exam schedules~~ → **Version 2** ([ADR 0007](../decisions/0007-personal-first-social-in-v2.md)).
- Which travel modes matter most for reminders: train only, or bus/flight too?

## 9. Definition of done for Phase 1
- [ ] Setup by table and by photo, with review step; "Share to KYA KARU" on Android.
- [ ] Holidays: manual + extraction.
- [ ] Daily marking with all statuses, offline.
- [ ] All formulas in `core` with unit tests for every edge case in §4.4.
- [ ] Suggestions on the Today screen.
- [ ] Leave planner.
- [ ] All graphs in §4.7.
- [ ] Attendance assistant with read + confirmed write actions, English + Hinglish, with an eval set.
- [ ] Exam schedule upload (seniors / past years / official) with review step.
- [ ] Exam & vacation prediction with ranges and confidence; trip-home and ticket-booking reminders.
- [ ] Installable PWA, evening reminder.
- [ ] Docs: ADRs for every new choice, agent doc, build log entries.

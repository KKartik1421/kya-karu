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
| **Timetable slot** | A repeating weekly class: weekday, start–end time, subject, room, **weight** (how many attendance units it counts as; default 1, even for a long lab — the student can raise it if their college counts every hour, ADR 0026). |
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
- **Login** *(ADR 0053, [ADR 0055](../decisions/0055-email-code-and-password.md))*: two checks, a 6-digit code sent to the email and a password, behind two buttons: **Sign up** (email → code → create a password → confetti → Sheru's questions) and **Login** (email + password → code → in). The email is checked before a code goes out (real mail server, no throwaway inboxes, "did you mean gmail.com?"). Forgot password goes through the code.
- **Degree and semester** *(ADR 0041)*: degree, branch (optional), the semester you're in and the total in the degree. Asked once and kept across semesters.
- **Subjects** *(ADR 0041)*: each with an optional teacher and its own target (beats the overall target). Timetable step 3 opens **By subject**: tick the weekdays each subject runs, then tap a time.
- **Calendar step** *(ADR 0041)*: "Your dates" first (Upload your calendar / Do it myself), then a Month or Year calendar, then that month's or this week's holidays. Add date offers my day off, local holiday, exams and semester break (length chips); college holidays and extra working days come from tapping a day.
- **One-off days on Today** *(ADR 0041)*: "Aaj class hui thi?" (pick whose timetable ran), Holiday, and Attendance milegi (any reason, any number of days, [ADR 0061](../decisions/0061-attendance-given-chill-late-start.md)), each with Change back.
- Semester dates, attendance rule (default 75%, editable), per-subject or overall.
- Option: "I'm starting mid-semester": enter current attended / held per subject so the numbers start correct.
- **Rough end date** *(added 2026-12-19, [ADR 0021](../decisions/0021-own-attendance-target.md))*: if the last day of classes isn't known, pick a month and "1st / 2nd / 3rd / 4th / last week". Classes are counted only until the first day of that week, so no bunk is overpromised.
- **My target vs the college minimum** *(ADR 0021)*: the college rule (e.g. 75%) and the student's own target (e.g. 70%, 85%) are separate. Bunty plans to the target; the college line stays on every screen, and a target below it shows a warning.
- **Exceptions** *(ADR 0024)*: a subject can be marked **lenient professor** (attendance not checked): its real % is shown, but it's never a must-go, Bunty doesn't warn, and it's left out of the overall % unless the student counts it. Any class can be flagged **⭐ test / viva today**, which makes it a must-go.

### 4.2 Timetable setup: three ways
1. **Table editor:** a weekly grid (days × time slots); tap a cell to add a subject. Works well on a phone.
2. **Photo / PDF upload:** student uploads a photo of the printed routine or a screenshot; AI reads it and fills the table. The student **always reviews and confirms** before saving (AI output is a draft, never saved silently).
3. **Share to KYA KARU:** on Android, the installed app appears in the phone's share menu, so a routine photo received on WhatsApp goes straight into the upload flow. (Web Share Target; iPhone users use normal upload.) **Built (2026-12-19, [ADR 0034](../decisions/0034-share-to-kya-karu.md)):** Bunty asks whether it's a timetable, exam schedule or college calendar (his guess first), then the normal reader and Check-it step take over; shared text goes into the paste box.

**From photo to a ready marking sheet** *(added 2026-12-19)*: once the student confirms the table extracted from their routine photo, the app combines it with the academic calendar (§4.2b) and generates the **whole semester's marking sheet**: every real class on every working day, already laid out. The student just ticks ✅ / ❌ / 🚫 for today, then tomorrow, and so on. No setting up dates by hand. The same sheet is the source of the calendar heatmap (§4.7).

**Built (2026-12-19):** the table editor at `/attendance/setup/timetable`: editable period timings and breaks (a typical Indian college day pre-filled), a week-at-a-glance grid, and a day view where tapping a free period adds a class; every class can be edited or deleted, labs can span several periods (counting as one class unless the student raises it), overlapping classes are flagged, and a day can be copied to other days. Subjects (with their own minimum and mid-semester start numbers) are managed at `/attendance/setup/subjects`.

**Photo upload built (2026-12-19, [ADR 0023](../decisions/0023-timetable-photo-claude.md)):** `/attendance/setup/photo`. The photo is shrunk on the phone, read by Claude into subjects and classes, and shown on a **"Check it"** screen beside the photo, where every row can be edited, added or deleted; clashes block saving. Subjects the student already has are matched so marks are kept. When attendance is already marked, the new timetable starts today and the old one ends yesterday (past records stay); deleting or replacing a marked class does the same. A demo works without uploading. Live accuracy on real timetables is not measured yet.

**Reader chain, own keys and files (2026-12-19, [ADR 0025](../decisions/0025-photo-reader-chain-own-keys-files.md)):** Excel, Word, CSV and text PDFs are read on the phone with no AI and no cost. Photos and scanned PDFs go to KYA KARU's Claude, then a free Gemini backup, then the student's own AI key (Gemini, ChatGPT, Claude or DeepSeek), which stays on their device. The founder can switch paid reading off (`PHOTO_READERS=none`) or give a few free photos per device (`PHOTO_FREE_LIMIT`). If no reader is available, the app says so and offers the other ways in.

**Photos read on the phone (2026-12-26, [ADR 0063](../decisions/0063-photos-read-on-the-phone.md)):** free, with no AI key and nothing uploaded; an AI (the student's own key) is only the backup.

*"Join your class's timetable" (shared with classmates) is a Version 2 social feature ([ADR 0007](../decisions/0007-personal-first-social-in-v2.md)). In Version 1, students share photos with each other on WhatsApp and each uploads their own.*

### 4.2b Academic calendar & real working days (India-first)
*Added 2026-12-19 ([ADR 0014](../decisions/0014-india-holiday-calendar.md)).* KYA KARU is built for Indian students first.

**Why it matters:** every number in §4.4 depends on `R`, the classes still to come. `R` is only right if the app knows exactly which days are real teaching days.

**Where the calendar comes from** (later sources override earlier ones):
1. **National holidays, built in:** the Government of India's official gazetted holiday list for the year (Republic Day, Holi, Id, Diwali, Christmas…), shipped with the app and reviewed every year. Festivals whose date depends on moon sighting (Id-ul-Fitr, Bakrid, Muharram, Milad-un-Nabi) are marked "may shift by a day".
2. **State and optional festivals:** the student's state picks extra festivals (Pongal, Onam, Bihu, Chhath, Ganesh Chaturthi…). Shown as suggestions to tick, since colleges differ.
3. **The college's academic calendar** (the most important): the student uploads its photo/PDF, AI extracts every entry (holidays, mid-sem and end-sem exam weeks, vacations, last teaching day, working Saturdays), and the student reviews before saving. Anything here overrides 1 and 2.
4. **Manual changes:** "college closed today due to rain", a strike, a fest.

**Calendar rules the engine understands**
- **Weekly offs:** Sunday always; Saturdays configurable: all working, all off, 2nd & 4th Saturday off, or 1st & 3rd off (common in Indian colleges).
- **Holidays:** single days or ranges (Diwali break, winter vacation).
- **Exam periods:** no regular classes on those days (mid-sems, end-sems, practical exams).
- **Working days declared by the college:** e.g. "Saturday 14 Sep is a working day, following Monday's timetable" (compensatory days).
- **Semester start and last teaching day.**

**What it computes** (in `packages/core`, never by AI)
- The list of **real working days** in the semester: all days minus weekly offs, holidays and exam periods, plus declared working days.
- **Total working days**, **days gone**, **days left**.
- Every **class session** on those days from the timetable, which gives `R` per subject and overall.
- A plain summary for the student: "This semester has 87 working days; 41 are done, 46 left. Holi and Diwali breaks are already counted."

If the student hasn't uploaded their college calendar yet, the app uses the national list and says clearly that numbers may change once the college calendar is added.

**Built (2026-12-19)** in `packages/core/src/calendar/`: `classifyDay`, `semesterDays`, `workingDaysSummary` (total / done / left, days off by reason), `generateSessions` (timetable → every class on every real working day, incl. compensatory days and mid-semester timetable changes) and `remainingUnits` (R per subject and overall). Built-in data: India 2026 and 2027 holidays and festivals across religions from drikpanchang (ADR 0016); the 17 national holidays are on by default and the student switches festivals on or off. **Screens built (2026-12-19):** semester setup with a live working-days count, and the holidays & calendar screen (month view, tap a day to add holiday / exams / vacation / working day, college dates list, Indian holidays with switches). **College calendar upload built (2026-12-19, [ADR 0030](../decisions/0030-college-calendar-and-local-holidays.md)):** `/attendance/setup/calendar/import`, from the "Upload college calendar" card on the calendar screen. Photo (AI, `doc: "calendar"`), or Excel/Word/CSV/PDF/pasted text read on the phone for free; a Check-it list with a switch and ✎ editor per date; event-only lines (fee payment, registration), dates already saved and dates outside the semester start switched off; semester start / last teaching day from the calendar can replace the saved ones.

**Local holidays (founder, 2026-12-19; built the same day, ADR 0030):** some state-government colleges have local holidays that aren't on any national list. A student can already mark one by tapping the day on the calendar screen. To add: the app remembers days marked as a local holiday, and the next year on (or near) that date Bunty asks "Is today a local holiday again?" with Yes / No; Yes marks the day off, No leaves it a working day. **Built:** mark any holiday 📌 local (calendar day sheet, entry editor, or by voice); `localHolidayAsks` in core finds last years' local holidays coming round within 7 days on a class day, and Today shows a Yes / No card. Yes adds this year's day (asked again next year), No changes nothing; each answer is remembered for that year.

### 4.3 Daily marking
- **Bunty's plan · this week** *(ADR 0042)*: the next 7 days with a suggestion on every class (a skip on one day counts against the next), and every subject's bunks left and classes to attend till semester end. Each class shows Bunty's suggestion; after marking, what he said vs what you did. Everything updates the moment a class is marked.
- **Bunty's workspace** *(ADR 0043)*: the plan opens from a button on Today into Week / Month / Semester views with overall %, classes went/held, bunked and bunks left; bunks are spread evenly over the semester.
- **You vs Bunty** *(ADR 0047)*: your bar beside Bunty's for each week or month on the graph.
- **Graph lines** *(ADR 0045, 0046)*: Attendance over time opens with You + Bunty's plan; At this pace and Every class can be switched on. Week by week and Every subject show where you are and Bunty's plan (orange), with no minimum or target lines.
- **Week picker** *(ADR 0044)*: in the workspace, Month → pick a week, Semester → pick a month then a week, to see Bunty's call for each day.
- **Semester report** *(ADR 0043)*: All sems on the graph lets you pick any semester and see its numbers, subjects and attendance sheet; the sheet has a Semester view and can be saved as a spreadsheet.
- **Extra class** *(ADR 0042)*: one class outside the timetable (subject, time, 1–3 hours, counts as ×1–3), on any day.
- **Attendance sheet** *(ADR 0042)*: on the semester graph, subjects × days by week or month, with each day's count and each subject's % till now.
- **Today screen:** today's classes in order, each with one-tap ✅ / ❌ / 🚫.
- "Attended all" shortcut; mark yesterday/any past day.
- Evening reminder if today is unmarked. **Built (2026-12-19, [ADR 0033](../decisions/0033-reminders-without-push-server.md)):** at the student's time (default 8 PM) Bunty pops up "Aaj ki classes mark kar 📝" if any of today's classes is unmarked; a phone notification too when allowed and the app is running; and the calendar file carries a daily alarm for when the app is closed. Ticket-booking reminders the evening before booking opens and on Tatkal morning. Settings: Bunty settings → 🔔 Reminders. True push waits for sign-in.
- **Built (2026-12-19):** the Today screen marks each class Went / Bunked / No class / Leave (tap again to clear), with "went to all" and "bunked all", a week date strip to mark any past day, and a nudge listing past classes not marked yet. Part-day planning is shown above the list for today and future days.
- Mark a whole day as a holiday ("college closed today").
- **Attend part of a day** *(added 2026-12-19)*: a day with 4 classes doesn't have to be all-or-nothing. "I'll skip the first 2 and go for the last 2" is a normal plan: each class is marked on its own.
- **Plan the day before deciding:** pick which of today's classes to attend and which to skip; the app shows instantly what that plan does to each subject (% after, safe skips left, any subject turning red) and suggests the best combination (e.g. "skip the 9 AM DBMS, but don't skip 11 AM OS").
- **Built (2026-12-19)** in `packages/core/src/attendance/dayplan.ts`: `planDay` (a chosen attend/skip plan → each subject before/after, flags any subject newly in danger) and `recommendDay` (skips only comfortably skippable classes, counts a morning skip against the same subject later in the day, suggests a whole day off when every class is skippable). 10 tests.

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
| **Safe skips left** (can still miss and stay ≥ p at the end) | `min(R, max(0, floor(A + R − p·(H + R))))`. The cap at R was added when the brute-force tests showed the uncapped formula promising skips that don't exist (30/30 with 2 left gave 8). |
| **Classes needed to recover** (attend in a row to get back to p now) | `ceil((p·H − A) / (1 − p))`, when below p |
| **Is recovery still possible?** | Best possible % ≥ p |
| Skip-impact simulation | Recompute all of the above with chosen future sessions set to Missed |

Compute with integer maths (minimum stored as a whole percent, e.g. `75`, so `100·A ≥ 75·H`) to avoid floating-point off-by-one errors at the boundary.

Edge cases to handle: `H = 0` at semester start, weight > 1, excused sessions, overall vs per-subject rules both enabled, semester end moved, timetable changed mid-semester (old sessions keep their history).

**Built (2026-12-19)** in `packages/core/src/attendance/`: `summarise`, `safeSkips`, `classesToRecover`, `isRecoverable`, `afterSkipping` / `afterAttending` (skip-impact simulation), `tally` (sessions → attended/held), `suggest`. Implementation notes:
- *Extra* classes are a flag on a session (`extra: true`), not a separate status; they are then attended or missed like any other.
- *Excused* sessions follow a per-college policy: `excluded` (default, not counted), `attended`, or `missed`.
- All formulas are checked in tests against a step-by-step brute-force simulation over 7,722 inputs.
- Still to build: generating sessions from the timetable minus holidays (which gives `R`), per-subject vs overall rules together, official-snapshot correction.

### 4.5 Suggestions: "Go / Can skip / Must go"
For each class today (and for the coming days), with a one-line reason:

- 🔴 **Must go:** subject is below or near the minimum, or safe skips = 0, or the student flagged this class as important (test, viva, assignment submission).
- 🟡 **Your call:** a skip is safe but uses up a limited buffer.
- 🟢 **Can skip:** comfortable buffer even after this skip.

Built as `suggest()` in core, returning a verdict plus a reason code (`important`, `below-minimum`, `no-safe-skips`, `uses-reserve`, `comfortable`, `relaxed` for a lenient professor); the UI and assistant turn the code into words. Thresholds: must-go if flagged, below the minimum now, or the skip would exceed safe skips; your-call if safe skips left after the skip fall below the reserve; otherwise can-skip.

Suggestion rules (first version, refined with real use):
- Keep a **reserve** of skips for emergencies (default: 2 per subject, configurable), and don't suggest spending it.
- Prefer **whole-day** skips over single classes (no point going for one lecture), and say so when a day has only safe-to-skip classes.
- Note **long-weekend opportunities** (a holiday on Friday plus safe skips on Thursday).
- Warn when "can skip" today would make next week a "must go" for everything.
- Learn from "I went but it didn't happen" patterns ("this class has been cancelled 4 of the last 6 Fridays").

### 4.6 Bunk / leave planner → Leave analysis
- "I want to go home from 20 to 24 Oct": shows every class in that range, the attendance after, and which subjects go red. Can save it as a **planned leave** so suggestions take it into account.
- "How many days can I take off this month?"

**Built (2026-12-19)** at `/attendance/leave` (a 🏠 tile on Today), with the maths in `packages/core/src/attendance/leave.ts` (9 tests):
- `leaveSessions`: the classes a trip would miss (inside the dates, today or later, not marked yet).
- `leaveImpact`: per subject, classes missed, % now → after, safe bunks after, and a status: **Safe**, **Uses reserve** (eats the emergency bunks), **Below for now** (under the target when back, still recoverable), **Goes red** (can't finish at the target even attending everything after) or **Chill prof**. Verdict: go / careful / risky, with Bunty's line in Hinglish or English, and the overall % before → after.
- `bestDaysOff`: "how many days can I take off?" for the rest of this month, next month or the whole semester. Takes whole class days, lightest first, keeping the emergency bunks in every subject; each suggested day can be tapped to plan it. A good plan, not guaranteed the largest.
- **Leave analysis (2026-12-20, [ADR 0048](../decisions/0048-leave-analysis-and-your-dates.md)):** trips are added in Holidays & calendar as **Trip / day off** (quick picks: Going home, Trip, Hiking, Wedding, Fest, Sick). The screen is now **Leave analysis**: your trips first, the analysis of the picked one (`?trip=<id>`), and a **"Tickets booked? Going anyway?"** card: exam clash (entered or Bunty's guess), the smallest fix (come back / leave *n* days earlier or later), no bunks before leaving, what each hit subject needs after, approved leave. Bunty's workspace lists upcoming trips with **Learn more →**. What-if dates and "how many days off" stay as secondary checks.
- **One job (2026-12-20, [ADR 0049](../decisions/0049-one-job-per-section.md)):** Leave analysis no longer adds trips; "+ Add a trip" opens Holidays & trips. It analyses saved trips, offers **better dates** (the same trip moved up to two weeks, then the smallest cut that helps; tap to preview, "Move my trip"), a **ticket plan per trip** (train/bus booking day, Tatkal, the trip back), **"When can I leave after exams?"** (your exam dates first, Bunty's guess otherwise) and the way into **Seniors' & past date sheets**.
- **Dates & target vs Holidays & exams (2026-12-20, [ADR 0050](../decisions/0050-dates-target-and-holidays-split.md)):** Dates & target has two buttons: **📅 Dates** (semester dates with a **"This is the final date"** switch, every exam by type: Mid-sem 1/2, End-sem, Lab exams, Other, and up to 2 **semester breaks**) and **🎯 Target** (college minimum, overall target, **per-subject target and minimum**, emergency bunks; **Save** makes Bunty recalculate and say so). The semester graph only shows the target. **Holidays & exams** has type tabs (All, Exams, Breaks, Home trips, Days off, Local holidays): exams and breaks are shown with "Change ↗" to Dates & target; the **home-trip planner** offers after each mid-sem / end-sems / any dates and says "leave on…, back by… is fine, till… carefully, after that hard"; saving a risky trip makes Bunty pop up "I don't think you should do that" with "Know more →" here. A confirmed final date **archives the semester by itself** the day after it is over (after end-sem and lab exams if later) and locks it (🔒 Final in My semesters); without a confirmed date Bunty asks once a day.
- **Saved trips** (stored as `leaves`): Today's safe bunks say "after your 🏠 trip", the day planner and Bunty's brief count the trip's classes as bunked (`withPlannedLeave`), and days inside a trip show a banner. The current % never changes until classes are actually marked. A new trip is checked on top of trips already saved.

### 4.7 Visuals
| Graph | Shows |
|---|---|
| **Subject bars** | Current % per subject, with the minimum line; colour by status (safe / careful / danger). |
| **Safe-skips gauge** | Per subject: skips left before danger. The headline number. |
| **Trend line** | Attendance % over the semester, with the minimum line. |
| **Projection chart** | Where each subject ends if you attend everything vs. skip N more. |
| **Calendar heatmap** | Each day coloured by attended / missed / cancelled / holiday. |
| **Weekly timetable** | The routine grid, today highlighted. |

**Built (2026-12-19): the "Semester graph"** at `/attendance/graph` (founder's name), linked from the Today screen:
- **Ideal rate**, chosen by the student and saved: Minimum, Safe (minimum + 5), 85%, 90%, Every class, or Custom (50–100% slider). Every chart draws it as a dashed line next to the red minimum line.
- **Headline numbers:** attendance now; **the share of remaining classes to attend to finish at the ideal** (or "out of reach" with the best possible %); where the semester ends **at this pace**; safe bunks left.
- **Attendance over time:** running % for the whole semester or the last 30 days, with "at this pace" and "go to every class" projections to the last class day, and a crosshair tooltip.
- **Week by week:** the attendance rate each week as bars (red when below the minimum), with tooltips.
- **Every subject:** % bars with minimum and ideal ticks and what it takes to finish at the ideal; tap one to see that subject's graphs. Overall or any single subject can be picked at the top.
- **Table view** with the same numbers. Maths in `packages/core/src/attendance/trend.ts` (`attendanceTrend`, `weeklyRates`, `paceFor`, `projectFinal`), 7 tests incl. a brute-force check of `paceFor`.
- **Year and all-semesters view ("Your journey")**, added the same day once past semesters are kept ([ADR 0018](../decisions/0018-keep-past-semesters.md)): every semester on one timeline (current in indigo, past in ink, typed-in ones as a dotted final line), a bar per semester with its own minimum and your ideal, and tiles for overall %, semesters that met the ideal, best and toughest semester. Tapping a bar opens that semester's graph read-only.
- **Moved (2026-12-20, ADR 0049):** "Your journey" and the per-semester report now live in **My semesters**; the graph keeps 30 days / Semester and `?range=all` opens My semesters.
- **My semesters** screen (`/attendance/semesters`): whole-college %, a card per semester, **Next sem** (saves this semester and starts fresh, optionally keeping subjects and timetable), add an older semester by typing attended/held from the college portal, edit or delete (with a confirmation).
- Still to build: the calendar heatmap.

### 4.8 The attendance assistant ("talk to a friend")
A chat where the student talks naturally, **in English or Hinglish** ("kal jaun ya nahi?", "aaj DBMS hua hi nahi").

It can:
- Answer: "Can I skip tomorrow?", "Which subject is worst?", "How many classes can I miss in OS?"
- Plan: "Can I go home next Thursday–Monday?"
- **Take actions** from chat: "DBMS didn't happen today" → marks it Cancelled; "I attended everything today" → marks all. Bunty marks at once, says exactly what he changed and offers **Undo** ([ADR 0027](../decisions/0027-bunty-phrases-and-voice.md); this replaces "confirm first").
- Explain the numbers in plain words, always using values from `core` (it never invents a percentage).

Tone: friendly, honest and direct, like a smart senior. It doesn't push bunking or lecture the student about it; it gives the real picture.

**Scope: Bunty only does attendance and classes.** Suggestions, bunk planning, marking, timetable, academic calendar, holidays and the exam/trip-home predictor. Anything else (money, food, studies…) is outside Bunty's job: Bunty says so in a line and, once Sheru exists (Phase 2), hands it over. This keeps the agent focused, cheaper to run and easier to test.

**Active Bunty built (2026-12-19, [ADR 0022](../decisions/0022-active-bunty.md)):** rule-based pop-ups when a class is bunked, attended or planned as a skip ("Mujhe lagta hai तुझे जाना चाहिए" / "I think you should go"), with Undo or "Okay, I'll go"; modes Always watching / Only when I ask / Paused; Hinglish or English; an Ask Bunty button for today's brief.

**Chat with phrases and voice built (2026-12-19, [ADR 0027](../decisions/0027-bunty-phrases-and-voice.md)):** `/attendance/chat`. Type or press 🎤 and speak in English, Hindi or Hinglish. About 60 common phrases are understood in code with no AI: marking ("aaj sir nahi aaye", "पहली दो नहीं गया, बाकी गया", "DBMS gaya, OS nahi", "kal class nahi hui"), planning ("sirf third class jaunga"), the calendar by voice ("25 को लोकल छुट्टी है", "mid sem exams 15 se 22 feb tak"), and questions ("kitne bunk bache?", "kal jaun?", "25 se 28 ghar ja sakta hoon?"). Marking happens at once with Undo; plans are saved for the Today planner; local holidays are remembered for next year. A phrase guide shows on the first visit and behind 💡. **AI helper built (ADR 0028):** a message the phrases miss goes to an AI that rewrites it into Bunty's phrases (so every change still has Undo), answers short attendance questions, or routes stress to Tele-MANAS 14416. 20 AI messages a day per student on KYA KARU's key; the student's own AI key removes the limit and lets Bunty chat about anything. Phrases also gained date ranges ("monday se wednesday nahi gaya"), late/proxy and "9 baje wali class".

Agent design: [`docs/agents/bunty.md`](../agents/bunty.md) and [`docs/agents/timetable-photo-reader.md`](../agents/timetable-photo-reader.md).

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

**Built (2026-12-19, [ADR 0029](../decisions/0029-exam-trip-predictor-design.md)):** `/attendance/exams`, with a Mid-sem / End-sem switch. Schedules come in four ways: a quick form where the student tells Bunty the first and last paper, number of papers and days off between them; pasted WhatsApp text; Excel/Word/CSV/PDF (all read on the phone, free); or a photo (the timetable photo reader with `doc: "exams"`). Mid-sems line up against when classes started, end-sems against the last class day. The prediction card shows first and last paper windows, a confidence chip, papers, usual gap, prep leave and a timeline; the ticket card shows the travel day, a countdown to booking (train 60 days ahead, Tatkal the day before, as settings), and the trip back if a past vacation is known. Leaving the last class days early is checked with the leave planner's maths. Official dates (a "This sem" schedule or an exam range in the calendar) replace the prediction and show how far off it was. Today has an "Exams & trip home" tile and a booking card three weeks before booking opens; Bunty answers "exams kab khatam honge?" and "ticket kab book karu?". Not done: seniors' subjects aren't matched to the student's (the likely order uses the seniors' names); booking push reminders come with feature 7.

**Updated (2026-12-20, [ADR 0049](../decisions/0049-one-job-per-section.md)): one job per section.** Exam dates are set only in **Dates & target** (also during setup): *Roughly* (month, week, how long, how many papers), *Start–end* (+ papers) or *Each paper*, with Bunty's check against his guess. They show as a read-only **📝 Exams** tab in Timetable and as "no classes" days in Holidays & trips. Going home after exams is a **trip** in Holidays & trips, tied to the exams so it moves with them. The "Exams & trip home" tile is gone: `/attendance/exams` is now **Seniors' date sheets** (seniors' and your past schedules only), opened from Leave analysis; tickets are planned per trip in Leave analysis, and Today's booking card, reminders, Bunty's chat and the calendar file follow the next saved trip.

**Updated (2026-12-20, ADR 0048):** a rough exam range from setup is one more clue for the prediction, not official dates. The prediction's bar became a dated step timeline (anchor → first paper → last paper → go home → back) with days to go and a Today marker. **Dates & target** now opens with **Your dates**: semester, exams (entered, else Bunty's guess), predicted go-home day, trips, breaks and local holidays, each opening the calendar editor (`?edit=<id>`, `?add=<kind>`, `&ret=1`).

### 4.10 Google Calendar
*Added 2026-12-19 ([ADR 0015](../decisions/0015-google-calendar-integration.md)).*

**Phase 1: classes in Google Calendar (one-way, no sign-in needed).** The app gives each student a private calendar link. They add it to Google Calendar once ("Add calendar → From URL") and see their classes, exams, holidays and trip-home reminders there, updated automatically. Works with Apple and Outlook calendars too. The link can be reset any time.

**Built (2026-12-19, [ADR 0031](../decisions/0031-calendar-file-before-live-link.md)): a calendar file first.** The private link needs the student's data on our server, which waits for sign-in (ADR 0017). So `/attendance/calendar` makes a `.ics` file on the phone: classes from today (room, ⭐ test days), holidays and breaks, exam periods and Bunty's likely end-sem dates, leave trips, booking-open and Tatkal reminders, each switchable, plus an optional reminder before each class. Steps for Google, iPhone and Outlook. When anything changes after the file was added, Today's "Google Calendar" tile says "changed, add again". The live link reuses the same builder once sign-in exists.

**Later: two-way connection.** Reading the student's own Google Calendar (e.g. to import events or avoid clashes) needs Google's sensitive-scope verification (it can take weeks; until then only 100 users can connect). Planned once the app has real users and a privacy policy, with its own ADR.

### 4.10b Real college life: classes over, teacher on leave, swaps
*Added 2026-12-21 ([ADR 0057](../decisions/0057-real-college-life-class-changes.md)).*

- **🏁 Classes over** (subject sheet): the syllabus ended early. Pick the last class day; the record so far becomes final ("🔒 Classes over · final 65%") and Bunty stops planning it. Switch it off to undo.
- **👨‍🏫 Teacher on leave** (Holidays & exams → Teacher on leave): pick the teacher or subjects and the days (or 1 week / 2 weeks / 1 month). Only their classes drop out; everything else stays. Marking "No class" on Today asks whether the teacher is away longer.
- **🔁 Swapped class** (Today, the 🔁 button on a class): pick the subject actually taught; Bunty offers to swap the other one back. A teacher taking two classes is two swaps.
- **😎 Lenient prof** (subject sheet, and Dates & target → Target): the subject is on its own, never in the overall or a group, with the student's own aim (Jab mann ho / 25–75% / any number).
- All of it can be said to Bunty, and all of it changes the class list itself, so Today, the plan, graphs, the semester report, Telegram and the extension follow at once.

### 4.11 Bunty on Telegram
*Added 2026-12-20 ([ADR 0056](../decisions/0056-bunty-on-telegram.md)).*

Bunty on the phone without opening the app, through a Telegram bot that **only reminds and records**: the day's plan every morning at the student's time (🔴 must go · 🟠 go · 🟡 your call · 🟢 can skip, urgent notes, safe bunks), "book your tickets" a chosen number of days before each trip, and evening buttons to mark each class (✅ Gaya · ❌ Bunk · 🚫 No class · ✚ Leave, or the whole day ✅ / 🏖️ Chhutti). Typed marks are noted too; /mark catches up the last 3 days. Taps reach the plan the next time KYA KARU opens; taps for a coming day wait until that day. Connected from Bunty's section ("Bunty bahar bhi"), Me or Bunty's settings.

## 5. Data model (draft)

Version 1 data is private to each student. `college`, `course`, `year` are stored anyway so Version 2 can connect students without a migration.

```
Student (college, course, year, state) ─┬─ Semester ─┬─ AttendanceRule (min %, scope: subject | overall | both, reserve skips)
         │            ├─ Subject (name, code, type, minPercent?, relaxed?, relaxedTarget?, endedOn?)
         │            ├─ TimetableSlot (weekday, start, end, subjectId, room, weight, validFrom, validTo)
         │            ├─ CalendarRules (weeklyOffs: Sunday + Saturday rule, semesterStart, lastTeachingDay)
         │            ├─ CalendarEntry (from, to, kind: holiday | exam-period | vacation | working-day,
         │            │                 name, source: national | state | college | manual, followsWeekday?)
         │            ├─ CalendarFeed (secretToken, createdAt, revokedAt): private Google Calendar link
         │            ├─ ClassSession (date, slotId?, subjectId, status, wentButCancelled, important, note)
         │            ├─ PlannedLeave (from, to, note)
         │            ├─ TeacherLeave (subjectIds, teacher?, from, to)          (ADR 0057)
         │            ├─ DutyDays (reason, from, to, attended or leave)       (ADR 0061)
         │            ├─ chill (since, until?) · comeback (from, filled classes) (ADR 0061)
         │            ├─ ClassSwap (classKey → subject actually taught)        (ADR 0057)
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

**Built (2026-12-19, [ADR 0032](../decisions/0032-offline-and-installable.md)):** a service worker saves every screen and its files the first time the app opens online; after that the whole app opens with no internet (checked with the server switched off: Today, graph, links between screens, marking by chat). Data stays in device storage (ADR 0017) rather than IndexedDB for now, and there's nothing to sync until sign-in exists. An offline pill shows at the top; photo reading says "No internet" up front; screens not saved yet show an offline page. The app installs to the home screen (install card on Home and Me; iPhone steps), with registry-built shortcuts.

## 7. Out of scope for Phase 1
Expenses, food, resources, opportunities, career, hostel life, and wellbeing are later phases (see [vision §7](../01-vision.md#7-proposed-rollout-to-be-confirmed)).

## 8. Open questions
- Do most target colleges count attendance per subject, overall, or both? (Supporting all three is assumed.)
- ~~Are labs usually counted with weight > 1?~~ **Answered:** one class by default (ADR 0026); a per-college default can come with college profiles.
- Do colleges commonly allow medical/duty leave to count as attended?
- ~~Should a student be able to keep **multiple semesters** (history) in Phase 1, or only the current one?~~ **Decided 2026-12-19: keep them** ([ADR 0018](../decisions/0018-keep-past-semesters.md)).
- ~~Class-shared timetables~~ and ~~crowdsourced seniors' exam schedules~~ → **Version 2** ([ADR 0007](../decisions/0007-personal-first-social-in-v2.md)).
- Which travel modes matter most for reminders: train only, or bus/flight too?
- Which Saturday patterns do target colleges actually use? (All four common ones are supported.)
- Where to get reliable **state-level** holiday lists for each state, and who reviews them each year?

## 9. Definition of done for Phase 1
- [x] Setup by table and by photo, with review step; "Share to KYA KARU" on Android (ADR 0034).
- [x] Academic calendar: national holiday list built in (reviewed yearly), state festivals as suggestions, college calendar upload with review, manual changes, local holidays asked yearly (ADR 0030).
- [ ] Working days, days left and class sessions computed in `core` from the calendar + timetable, with tests.
- [ ] Marking sheet generated from the confirmed timetable photo.
- [ ] Part-day attendance and the "plan my day" preview.
- [x] Calendar for Google / Apple / Outlook: a file now (ADR 0031); the live private link comes with sign-in.
- [x] Daily marking with all statuses, offline (ADR 0032).
- [ ] All formulas in `core` with unit tests for every edge case in §4.4.
- [ ] Suggestions on the Today screen.
- [x] Leave planner → Leave analysis (ADR 0048).
- [ ] All graphs in §4.7.
- [ ] Attendance assistant with read + confirmed write actions, English + Hinglish, with an eval set.
- [x] Exam schedule upload (seniors / past years / official) with review step (ADR 0029).
- [x] Exam & vacation prediction with ranges and confidence; trip-home and ticket-booking plan (ADR 0029). Push reminders come with feature 7.
- [x] Installable PWA (ADR 0032; install option in the menu, ADR 0033) and evening reminder (ADR 0033).
- [ ] Docs: ADRs for every new choice, agent doc, build log entries.

## Health check (2026-12-26)

Backup file on the Me page, server-side AI limits and security headers ([ADR 0062](../decisions/0062-health-check-limits-headers-backup.md)). Timetable edits count from the day they are made; past attendance stays as marked. PDF timetables are read in both layouts (days down the side or across the top) without AI.

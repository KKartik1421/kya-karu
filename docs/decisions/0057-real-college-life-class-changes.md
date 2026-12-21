# 0057 — Real college life: classes over, teacher on leave, class swaps; lenient profs on their own; cards that open

**Status:** Accepted (supersedes ADR 0024's "count a lenient subject in the overall" switch)
**Date:** 2026-12-21
**Deciders:** Founder (problems and the two updates), Claude (design and build)

## Context

The founder found three things the timetable could not show:

1. **A subject's syllabus finishes early**, a month or two before the semester ends. After that its classes stop, so it should drop out of Bunty's planning, and its record so far becomes final.
2. **A teacher goes on leave for days** ("Sharma sir 2 weeks chhutti pe"). Only that teacher's classes stop; for those subjects it is like a holiday, for everything else nothing changes.
3. **Teachers swap classes**, or one teacher takes another's slot, sometimes two in a day. The slot should count for the subject actually taught.

And two updates:

- **Lenient professor:** a subject marked lenient must become "a different entity altogether": never in the overall or in a group, with its own % that the student picks, and clearly marked as lenient.
- **Homepage cards:** each "what Bunty can do" card should open, in a smooth and stylish way, and list everything that part of the app does.

Constraints: everything must flow through to the numbers, plans, graphs, Telegram and the extension at once (real-time, ADR 0020's "one model"); one job per screen (ADR 0049); attendance maths stays in code.

## Options considered

### Where each change lives
- **A: one new "Changes" screen for all three.** Pros: one place. Cons: a fourth place for dates, which the founder already asked us to avoid; swaps happen on a given day, so they belong on Today.
- **B: put each change where the student already is (chosen).** "Classes over" is a fact about a subject → the subject's sheet. A teacher's leave is a range of days → Holidays & exams, as a new "Teacher on leave" kind. A swap happens on one day → a 🔁 button on that class in Today. Bunty's chat understands all three, and marking "No class" offers to add a leave.

### How the changes reach the numbers
- **A: store them as marks** (e.g. mark every leave day "cancelled"). Cons: changes the student's own marks; undoing a leave would need to know which marks it made.
- **B: change the class list itself (chosen).** One function, `withClassChanges`, runs after the timetable and extra classes are turned into a class list: it applies swaps, drops classes after a subject's last day, and drops classes in a teacher's leave. Everything downstream (Today, the plan, graphs, report, Telegram feed, extension feed) already reads that list, so all of it updates with no extra code.

### Lenient profs
- **A: keep ADR 0024's switch to count a lenient subject in the overall.** Cons: the founder wants it completely separate; a switch makes it half-in.
- **B: always on its own, with its own aim (chosen).** Never in the overall %, never in a group, no college minimum; the student picks an aim (Jab mann ho / 25 / 40 / 50 / 60 / 75 or any number), and Bunty plans that subject alone to it. "Jab mann ho" (aim 0) means Bunty never nags about it. The flag ⭐ for a test or viva still works (ADR 0024).

### Homepage cards
- **A: a separate page per card.** Cons: leaves the scroll story.
- **B: the card grows into a panel in place (chosen).** It grows out of the card's own spot (FLIP animation), lists every feature of that part with a staggered rise, and shrinks back into the card on close. The list comes from the feature registry (`Feature.details`), so future guides get the same panel by adding data, not code (ADR 0011).

## Decision

- **Classes over:** `Subject.endedOn` (last class day), set in the subject's sheet with a live "🔒 Final: X%" preview. Classes after it don't exist. Shown as "🔒 Classes over · final X%" in Subjects, Today's table and the graph. Undo by switching it off.
- **Teacher on leave:** `AppData.teacherLeaves` ({subjects, teacher, from, to}), added in Holidays & exams → 👨‍🏫 Teacher on leave (pick the teacher or the subjects; 1 week / 2 weeks / 1 month presets; live "N classes won't count"). Only those subjects' classes in those days drop out. Today shows a note on affected days. Marking "No class" asks whether the teacher is away longer and opens the form pre-filled.
- **Swaps:** `AppData.swaps` (class key → subject taught). Today's 🔁 button: pick the subject taught, then Bunty offers the other half of the swap on the same day. "↩ timetable wala" undoes. A teacher taking two classes is two swaps.
- **Chat:** three new intents in `@kyakaru/core` phrases: `ended` ("OS ka syllabus khatam"), `teacher-leave` ("Sharma sir 2 hafte chhutti pe"), `swap` ("aaj DBMS ki jagah OS hua"), in English, Hinglish and Devanagari. Each applies right away with Undo (ADR 0027). Telegram typed lines go through the same reply, so they work there too.
- **Lenient profs:** `Subject.relaxedTarget` is the student's own aim; lenient subjects are out of every overall (Today, workspace, graph, semester report), listed apart as "😎 Lenient profs". The aim can be changed in the subject's sheet and in Dates & target → Target. `relaxedInOverall` is no longer read. A subject's own minimum and target are kept while it is lenient, so switching lenient off brings them back.
- **Cards:** `Feature.details` (one list per highlight, tested to match); Bunty's reel gets a 12th card, "Real college life", with its own visual.

## Consequences

- Telegram and the browser extension needed no code change: both read the same class list, so swaps, leaves and finished subjects reach them as soon as the app is opened.
- A finished subject's record can't be changed by later marks (there are no later classes), which is what "final" means; switching "Classes over" off brings its classes back.
- ADR 0024's overall switch is gone; old data with `relaxedInOverall: true` is simply ignored.
- Old semesters keep working: none of the new fields are required.
- Bug found while checking: the graph and the semester report still counted lenient subjects in the overall line. Fixed (they now use the same "counts in overall" rule) and covered by a test.

# 0052 — Bunty extension: three calm reminders, not one per class

**Status:** Accepted
**Date:** 2026-12-20
**Supersedes:** the reminder list in [ADR 0051](0051-bunty-browser-extension.md) (the extension's design, privacy and memory rules stay)

## Context

After seeing ADR 0051, the founder described what Bunty in the browser should be: *"it will just remind you if you have an important class to go… not time bound. In the morning, at a particular time, it will appear and show you that today at this time you have to attend this class. Just a reminder, and also a reminder to mark that class on the website. And if any trip is coming up, Bunty will just remind you: book the tickets now, you have a trip on this day, about 2 days before. That's it."*

ADR 0051 rang before every must-go class, before exams, the evening before trips, and on booking and Tatkal mornings: too many pop-ups for a reminder that should stay out of the way.

## Decision

The extension shows three kinds of reminders, for the next 7 days:

1. **Morning** (time picked in the extension: 6:30–9:00 AM, default 7:30): today's must-go classes with their times, e.g. "Aaj ye classes zaroori ⏰ · DBMS 9:00 AM · OS 10:50 AM · 2 skip kar sakta hai". With none: "Aaj 4 classes, koi zaroori nahi 😎".
2. **Evening** (Bunty's reminder time from the app, default 8 PM): "Aaj ki classes mark kar 📝" on class days. It drops out by itself once the day is marked (the app rebuilds the list).
3. **Two days before a trip**, in the morning: "Fri, 25 Dec ko trip: ticket abhi book kar 🎫". A trip added less than two days ahead gets it the same day.

Nothing is tied to a class's start time; no exam, Tatkal or booking-day alarms in the extension (those stay inside the app). Items carry a date and either "morning" or a time; the extension applies the student's morning time. Nothing stays on screen until dismissed.

## Options considered

- **Keep per-class alarms 15 minutes before.** Rejected by the founder: not time-bound, just a reminder.
- **Morning time set in the app.** Rejected for now: it only matters to the extension, so it lives in the extension's popup.

## Consequences

- At most two or three notifications a day. The list is up to 40 items.
- Exams and ticket-booking days are still reminded inside the app (ADR 0033) and in the calendar file.

## Addendum, 2026-12-20: the plan's time is the student's choice here too

Same three choices as Bunty on Telegram (ADR 0056, addendum 3), set in the extension's popup: 🌙 night before (8:30–10:30 PM), ☀️ morning (6:30–9 AM), ⏰ before the first class (30 min–2 h). The app now sends each day's first class time (`first`) and a "Kal…" title for the night version (`nightTitle`) with the plan item; `timing.js` (shared by the worker and the popup) works out when each reminder fires. Until a choice is made, Bunty's icon shows an orange "?" badge and the popup's question glows. Extension version 0.3.0.

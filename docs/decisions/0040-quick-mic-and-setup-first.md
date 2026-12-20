# 0040 — Ask Bunty is a quick mic; new students start in setup

**Status:** Accepted
**Date:** 2026-12-20
**Deciders:** Founder (request), Claude (design)

## Context

The founder tried the app and asked for two changes:

1. Tapping **Ask Bunty** opened the whole chat page. They wanted Bunty to just listen: tap, a mic appears, say "mark my operating systems class present", and see the class get marked on the spot. The chat stays available, but as an option.
2. A first-time student who opens Bunty saw a "Set up your semester" card on an empty Today screen. They wanted setup (semester, subjects, timetable, holidays) to open straight away. They also asked to clear all the sample data in their browser and start fresh.

While testing, one more problem showed up: on a Sunday, "mark OS present on Friday" was read as the **coming** Friday (Christmas, no classes). You can only be present at a class that already happened.

## Options considered

### Ask Bunty

#### Option A — keep the chat page, auto-start its mic
- Pros: no new UI.
- Cons: still leaves the screen the student was on, so they can't see the class get marked. Exactly what the founder said they didn't want.

#### Option B — a small mic panel over the current screen (chosen)
- Pros: the student stays on Today and watches the class light up; one tap to undo; the full chat is a link inside the panel.
- Cons: the panel can cover the class it just marked, so the page has to make room and scroll (solved below).

#### Option C — an always-on "Hey Bunty" wake word
- Pros: truly hands-free.
- Cons: browsers only allow listening after a tap, a mic that stays on drains cheap phones and worries students about privacy, and the speech service needs internet. Not worth it for a web app.

### First visit

#### Option A — keep the setup card on Today
- Cons: one extra tap, and an empty Today screen is a weak first impression.

#### Option B — send a brand-new student straight to setup (chosen)
- Pros: they land where the first job is. A student who has started setup but not finished still sees Today's "finish setup" card, so they aren't bounced around.

## Decision

- **Quick mic.** Tapping the floating Bunty opens a small panel and starts listening at once (the browser's own speech-to-text, as in ADR 0027). What Bunty hears appears live. His ~60 phrases handle it, with the AI helper for the rest (ADR 0028). Changes apply immediately. The panel shows his reply with **Undo** and a "Full chat" link, plus a type box for browsers that can't listen.
- **Seeing it happen.** Bunty announces which classes he changed. Today jumps to that day, scrolls the class into view, outlines it in indigo with a "🐓 Bunty marked" badge, and the Went / Bunked button switches with its pop. While the panel is open the page gets extra room at the bottom, so the class can scroll clear of the panel on phones.
- **"Present" and "absent" mean the past.** A weekday said with present / absent / bunked marks the day just gone ("mark OS present on Friday" on a Sunday → Friday 18 Dec). Plans ("Friday ko sirf OS jaunga") still mean the coming day.
- **Setup first.** If a student has no semester, subjects or timetable yet, `/attendance` sends them to `/attendance/setup`. Its Back button goes Home until something is set up, so it can't loop.
- The voice and AI-call code moved into `lib/bunty-voice.ts`, shared by the chat and the quick mic.

## Consequences

- One copy of the speech and AI-helper code; the chat now also lights up classes it marks.
- Voice still needs a browser with speech recognition and internet (Chrome, Edge, Safari). Elsewhere the panel's type box does the same job.
- The Browser pane used for testing blocks microphones, so real speaking was not tested; the typed path, the marking, the highlight, Undo and both screen sizes were.
- The founder's browser data was cleared (sample semester, chat history, AI counters, an old backup), so the app starts at setup.

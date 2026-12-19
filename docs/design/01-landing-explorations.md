# Design exploration 01: two landing-page styles

**Date:** 2026-12-19 · **Decision:** [ADR 0008](../decisions/0008-visual-direction.md) (accepted by the founder)

## Why

For students, **attraction is the main factor**. The founder supplied two design briefs and asked which one looks more stunning. The founder also set the rule that **whichever style wins becomes the theme for the whole mobile app**, not just a landing page. So each was judged on:

1. Wow factor on first view.
2. How it looks and works **on a phone** (our users are mobile-first, often on cheap Android phones).
3. Whether it is a **full visual system** that can carry app screens (timetable grid, attendance graphs, chat, forms), not just one hero section.
4. Whether we could legally and practically use it.

Both were built exactly from their briefs and checked in a browser at desktop (≈1200px) and phone (375px) sizes.

| | Location | Run |
|---|---|---|
| Design 1: "Novu® London" | `design/explorations/01-novu/index.html` | preview config `design-01-novu` (port 5173) |
| Design 2: "VANGUARD" | `design/explorations/02-vanguard/` (React + Vite + Tailwind) | preview config `design-02-vanguard` (port 5174) |

Preview configs are in `.claude/launch.json`.

## Design 1: Novu® London

A warm bone-white studio look, black ink type, one hot-orange accent, film grain, and a **3D mascot** (a fennec fox in orange shades and a varsity jacket). On desktop, scrolling drives a video: the camera orbits the walking mascot, forwards and backwards with the scroll.

**What we saw**
- Desktop: genuinely stunning. The orbit (front close-up → back of jacket → profile walk → front full-body) is smooth; panels and the partner carousel land well.
- Phone: clean stacked layout with still images, which still looks premium, but **the 3D orbit, its signature effect, does not run on phones** (by design of the brief: it's heavy, using WebCodecs and a 241-frame cache).

**Strengths**
- A complete **design system**: colour tokens, two fonts, pill buttons, numbered section labels, cards, bold wide headings. These map directly onto app screens.
- **The mascot**: a character students can recognise and love. In an app it can be the face of the assistant, react to attendance ("chill, you can skip" vs. "bro, go to class"), fill empty states, and appear on WhatsApp share cards. That attraction lasts beyond the landing page.
- Light background: readable outdoors and on cheap screens.

**Weaknesses**
- The scroll-scrubbed video is desktop-only and far too heavy for inside an app.
- The tone is luxury fashion; it needs a friendlier student voice.
- Grain and vignette overlays cost performance on low-end phones.

## Design 2: VANGUARD

A full-screen looping video with big white condensed headings, an agency-style layout and a stats row.

**What we saw**
- Desktop and phone both work. The looping video autoplays on phones and the menu overlay is smooth.

**Strengths**
- Phone-friendly motion: a muted looping video works everywhere.
- The **big stats row** ("250+ / BRANDS TRANSFORMED") is a great pattern for showing attendance ("78% / DBMS").
- Very light to build.

**Weaknesses (blocking)**
- **The background video shows famous franchise characters** (a Ninja Turtle and Geralt from The Witcher). We cannot use it.
- The headline font is a **"DEMO" font from a free-font mirror**; commercial licence unclear.
- It's a one-screen hero, not a system: a dark, full-bleed video style doesn't translate into timetable grids, graphs and forms.
- Generic "agency template" look, with nothing ownable.

## Recommendation

**Go with Design 1's visual language, rebuilt mobile-first, and borrow two ideas from Design 2.**

From Design 1, keep:
- Warm bone background, black ink, **one bold accent colour**, bold wide headings, pill buttons, numbered labels.
- A **KYA KARU 3D mascot** as the heart of the brand and the face of the assistant.

Change for mobile:
- Replace the desktop-only scroll orbit with **short looping mascot clips** (small muted videos, which do work on phones), plus stills and simple reactions.
- Use grain/vignette only on marketing pages, never inside app screens.
- A friendly student voice (English + Hinglish) instead of luxury fashion.

From Design 2, borrow:
- **Muted looping video** for hero moments on phones.
- The **big-number stats row** for attendance numbers.

Open design question: the brand accent colour must not clash with the status colours used for "must go / your call / can skip" (red / yellow / green). To be settled in the design-tokens doc.

**Next step:** design the KYA KARU mascot (character, outfit, poses/reactions), then a mobile style guide (tokens, type, components), then Phase 1 screens.

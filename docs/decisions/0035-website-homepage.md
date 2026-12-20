# 0035: The website homepage at `/`, the app at `/home`

**Status:** Accepted
**Date:** 2026-12-19
**Builds on:** [0008](0008-visual-direction.md) (design 1 look), [0011](0011-pluggable-feature-modules.md) (feature registry), [0012](0012-attraction-first-design.md) (attraction first), [0019](0019-build-order-features-website-mobile.md) (build order)

## Context

With all Phase 1 features built, the build order (ADR 0019) moves on to the website. The founder asked for a homepage based on design exploration 1: the scroll-driven 3D mascot (Sheru instead of the fox), the squad as character cards, a menu at the middle of the left edge instead of a top bar, and plain, slangy copy that explains what KYA KARU is, every planned feature, why it isn't just a calendar app, and that it's a simple student helper rather than a big AI product.

## Decision

- **Routes:** the website lives at `/` in an `app/(site)` route group with its own layout (no app menus). The app moved to an `app/(app)` group; its home is now `/home`, and the installed app starts there (`start_url /home?source=app`). Route groups don't change any other address.
- **Sections:** hero with the fitted KYA KARU wordmark and Sheru; a pinned story ("Not an AI lab. Just a senior." / "Meet the squad."); a tilted marquee of student questions; the live feature (Bunty) with every highlight and a phone mock-up; "Not just a calendar app" comparison; "Just a helper. Seriously." (maths by code, AI only where it helps, data on the phone, offline, Hinglish, free); the squad cards; the roadmap by phase plus "Version 2: campus community"; an indigo "Ask Sheru." call to action; a footer with an outlined wordmark.
- **Everything from the registry:** the live feature section, squad cards, roadmap, menu emojis and footer links are built from `FEATURES` / `SHERU`. Each feature gained a `highlights` list (3 to 9 plain-language bullets) for this. A new feature shows up on the website without touching the page.
- **Menu:** a frosted capsule fixed at the middle of the left edge with a section dot rail (hover shows the name), a menu button that opens a full-screen overlay with huge numbered links, and an indigo "open the app" button. On phones it's a round button at the bottom-left.
- **Motion (all off with prefers-reduced-motion):** Lenis smooth wheel scrolling, reveal on scroll, Space jumps between sections, per-letter wordmark entrance, masked copy lines, marquee, draggable auto-drifting squad track, hover lifts. Grain and vignette as in design 1.
- **The scroll-driven Sheru (ADR 0036):** a sticky scene behind the hero and story. On desktop a portrait clip of Sheru is scrubbed with the scroll (every frame a keyframe, so seeking is instant both ways) and slides left / right to make room for each story panel. On phones a small looping clip plays instead, so mobile data isn't spent on scrubbing. A still poster shows first, and with reduced motion. The files are in `apps/web/public/mascots/`; swapping in a better clip is just replacing a file.

## Options considered

| Option | Why not |
|---|---|
| Keep the app at `/` and put the website at `/about` | The website is the first thing a new student opens; the app is one tap away ("Open the app") and the installed app starts at `/home` anyway. |
| Design 1's WebCodecs frame cache (decode every frame to JPEG in workers) | Built for Kling clips with a single keyframe. Re-encoding our clip with every frame as a keyframe makes a plain `<video>` seek instantly, with no workers and no extra code. 4.4 MB on desktop. |
| Scrub the video on phones too | Costs mobile data and battery on cheap phones; a 0.7 MB loop looks just as alive there. |
| A top navigation bar | The founder asked for a menu at the middle of the left edge, not a "regular AI site". |
| Framer Motion / GSAP for the motion | Not needed: CSS keyframes, a single requestAnimationFrame loop and Lenis (about 10 KB) cover it. |

## Consequences

- Links to the old app home (`/`) now go to `/home`; the bottom bar, side menu, offline page, share screen and manifest were updated.
- The page is static (`○ /` in the build); the clip files are served as static assets.
- Copy promises only what is built or planned in the registry; the roadmap moves on its own as features change phase.

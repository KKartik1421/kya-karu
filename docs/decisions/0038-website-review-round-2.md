# 0038 — Optional card row, scroll-only Sheru and Cheeku's wider scope

**Status:** Accepted
**Date:** 2026-12-20
**Deciders:** Founder (what to change), Claude (how)

## Context

Second round of the founder's website review (ADR 0035 built the site). Three things changed how the site behaves or what a guide covers:

1. "Everything Bunty does" pinned the page for 3.2 screens: visitors had to scroll through every card to get past it.
2. On phones Sheru's clip looped on its own; the founder wants him to move only with the scroll.
3. Cheeku was described as "internships". The founder: Cheeku is for the student's whole future.

## Options considered

**Cards**
1. Keep the pin, add a "Skip" button. Still forces the scroll for anyone who doesn't notice the button.
2. **A row you swipe, drag or flip with arrows, plus "See all" for a grid** *(chosen)*. The section is one screen tall; looking at the cards is the visitor's choice.

**Sheru on phones**
1. Keep the loop (cheaper on data). Rejected by the founder.
2. **Scroll-scrub everywhere** *(chosen)*, with a lighter all-keyframe clip for phones (`sheru-orbit-sm.mp4`, 540 px wide, 2.1 MB) so seeking stays smooth on cheap phones.

**Cheeku**
1. A second guide for exams and skills. More characters, split responsibility.
2. **Widen Cheeku's feature to "Future & opportunities"** *(chosen)*: internships and jobs, hackathons, competitions and scholarships, competitive exams (GATE, CAT, GRE, UPSC and more) with a prep plan, skills to learn next, higher studies, and a resume that updates itself.

## Decision

As chosen above. The guide's name in the card heading is also a picker (any guide's cards, each guide in their own colour, `GUIDE_COLORS`), so the same section serves the whole squad.

## Consequences

- Supersedes ADR 0035's pinned sideways reel; the rest of ADR 0035 stands.
- Supersedes the "Opportunities" scope row for Cheeku in ADR 0010 (the squad itself is unchanged).
- Phones download about 2 MB for Sheru on the homepage (the old loop was 1.3 MB). Reduced motion still shows a still picture and loads no video.

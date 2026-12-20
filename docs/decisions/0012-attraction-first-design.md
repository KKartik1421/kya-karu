# 0012 — Attraction first: add cool design touches freely, founder removes what they don't like

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

KYA KARU is built for students, and the founder's view is that **attraction is the deciding factor**: if the app doesn't look and feel exciting, students won't open it, however good the maths is. Asking permission for every animation or hover effect slows the work down and produces a safer, duller app.

## Options considered

### Option A — Propose each design touch and wait for approval
- Pros: founder sees everything before it ships.
- Cons: slow; small touches never get made; the app ends up plain.

### Option B — Add design touches freely; founder removes what they don't like (chosen)
- Pros: the app gets the polish students notice (motion, hover, micro-interactions, trending styles); the founder edits after seeing it live, which is easier than judging from a description.
- Cons: some work gets thrown away; needs a clear list so removals are easy.

## Decision

1. **Primary design rule:** whenever an animation, hover effect, micro-interaction, transition or trending visual style would make KYA KARU look cooler or more attractive, add it **without asking first**. The founder says "remove it" for anything they don't like.
2. **Every addition is listed** in [`docs/design/additions.md`](../design/additions.md) (what, where, date), so any one can be found and removed quickly. Removed items stay in the list, marked removed.
3. **Guardrails** (these keep the app attractive on a student's real phone, they are not reasons to hold back):
   - Must stay smooth on low-end Android phones: animate `transform` and `opacity`, avoid heavy libraries for small effects, lazy-load big media.
   - Respect `prefers-reduced-motion`: motion turns off, the content stays.
   - Never hide or delay the numbers a student needs (attendance %, safe skips).
   - Red / amber / green stay reserved for attendance status ([ADR 0009](0009-mascot-sheru.md)).
   - Stay within the visual language of [ADR 0008](0008-visual-direction.md); new touches add excitement, not a second style.

## Consequences

- Prototypes and app screens will include motion and effects by default.
- `docs/design/additions.md` becomes the single place to review and prune them.
- CLAUDE.md lists this as the primary design rule for every future session.

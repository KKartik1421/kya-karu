# 0008 — Visual direction: Design 1 language, mobile-first, with a mascot

**Status:** Accepted (founder approved 2026-12-19)
**Date:** 2026-12-19
**Deciders:** Claude (recommendation), approved by the founder

## Context

Attraction is the main factor for a student product. The founder supplied two design briefs and set the rule that the chosen style becomes the theme for the **whole mobile app**. Both were built and reviewed on desktop and phone; full comparison in [`docs/design/01-landing-explorations.md`](../design/01-landing-explorations.md).

## Options considered

### Option A — Design 1 ("Novu®"): bone studio, ink type, one accent, 3D mascot, scroll-driven video
- Pros: stunning; a complete, reusable design system; the mascot gives lasting brand attraction and a face for the assistant; light background reads well on cheap screens.
- Cons: its signature scroll-orbit effect is desktop-only and heavy; luxury-fashion tone.

### Option B — Design 2 ("VANGUARD"): full-screen looping video, white condensed type
- Pros: works on phones as-is; simple; good big-stats pattern.
- Cons: the supplied video shows famous franchise characters (unusable); demo font with unclear licence; a single hero, not a system; generic look.

## Decision

Adopt **Design 1's visual language, rebuilt mobile-first**: warm light background, ink type, one bold accent, wide bold headings, pill buttons, numbered labels, and a **KYA KARU 3D mascot**. Replace the desktop-only scroll orbit with short looping mascot clips and stills. Borrow Design 2's muted looping video for hero moments and its big-number stats pattern.

## Consequences

- We need our own mascot (none of the Novu or VANGUARD assets can be used for KYA KARU).
- A mobile style guide (design tokens, type scale, components) comes before Phase 1 screens.
- Accent colour must be chosen so it doesn't clash with the attendance status colours.
- Heavy effects (grain, video) are limited to marketing pages and special moments; app screens stay fast on low-end phones.

# 0019 — Build order: features first, then the full website, then the mobile app

**Status:** Accepted; step 4 (mobile app) is paused by [ADR 0020](0020-web-first-mobile-app-paused.md)
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

The founder set the order of work while the year graph was being built: finish the features, then build the full public website in the style of the Novu prompt, test everything on the web, and only then move to the mobile app version.

## Options considered

- **Website first:** looks finished early, but there would be little real product to show on it, and its sections would need rewriting as features change.
- **Website and features in parallel:** splits attention; the website would describe features that don't exist yet.
- **Features → website → mobile app (chosen):** the website shows what really exists; the app is proven on the web before any phone-specific work.

## Decision

1. **Features first**, starting with finishing Phase 1 (attendance & classes), built mobile-first inside the web app (PWA, ADR 0002).
2. **Then the full website**: a normal multi-section site with hero, information sections (what KYA KARU offers, the idea, the vision), menu and footer, built from the home-page prototype (`design/prototypes/home/`). On desktop it gets the original **scroll-driven 3D animation** from the Novu prompt (camera circling the mascot as you scroll); phones keep looping clips and stills (ADR 0008).
3. **Web check**: the website and app are tested and finished on the web.
4. **Then the mobile app version**, reusing the server side and core logic (ADR 0003).

## Consequences

- Website work waits; the prototype stays as the reference for it.
- The 3D scroll animation needs the generated Sheru videos (docs/design/02-mascot.md); those can be made any time before step 2.
- The choice of mobile app technology gets its own decision at step 4.

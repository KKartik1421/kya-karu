# 0020 — Web first; the mobile app is paused

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder
**Supersedes:** the mobile-first design bullet of [ADR 0002](0002-platform-pwa-first.md) and step 4 of [ADR 0019](0019-build-order-features-website-mobile.md)

## Context

ADR 0002 chose a web app (PWA) with a mobile-first design, and ADR 0019 put "the mobile app version" right after the website. The founder clarified: KYA KARU is a **web-centric** product. A mobile app comes only once every web phase is built and real users have given good feedback, and it will be planned in a separate conversation because a mobile app may need different features.

## Options considered

- **Keep mobile-first design:** optimises for phone browsers, but the founder wants the web experience (laptop and desktop browsers) to be the main one.
- **Build web and mobile together:** rejected by the founder; the two may need different features, so working on both at once doesn't fit.
- **Web first, mobile paused (chosen).**

## Decision

1. **Design is web-centric.** Every screen is designed for a desktop/laptop browser first (wide layouts, a side menu, hover states), and still works well in a phone browser (responsive down to 375px; ADR 0002's offline and low-end-phone rules still apply).
2. **All phases are built and finished on the web**, then checked with real users.
3. **The mobile app is paused.** It starts only after every web phase is done and user feedback is good, in its own conversation and with its own decisions. No mobile-app-only work happens until then.

## Consequences

- The app shell gets a desktop layout (side menu, wider content area); the bottom tab bar stays for phone browsers only.
- The full website (ADR 0019 step 2) is still built after the features, with the scroll 3D animation on desktop.
- ADR 0002 and ADR 0019 keep their other decisions.

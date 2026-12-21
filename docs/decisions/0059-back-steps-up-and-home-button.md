# 0059 — Back steps up a level, and a Home button on every app screen

**Status:** Accepted
**Date:** 2026-12-21
**Deciders:** Founder (problem: Back rewinds every page; wants a Home button), Claude (design and build)

## Context

Inside the app, the browser's Back button replayed every screen the student had visited (Today → setup → subjects → targets → …), and after logging in it could even land back on the login curtain. The founder wants Back to behave like an app: from any screen inside a guide, go to that guide's main page; from the main page, go home. And a visible button to go straight to the homepage.

## Options considered

### A — Leave history alone, only add a Home button
- Pros: nothing to build beyond a link.
- Cons: Back still rewinds every page, which is the actual complaint.

### B — Replace every page (never add history)
- Pros: Back always leaves the app straight away.
- Cons: Back from a setup screen would skip Bunty's main page and leave the site.

### C — Levels (chosen)
Three levels: home and the top tabs (/, /home, /ask, /squad, /me); a guide's main page (a registry route such as /attendance); anything inside a guide. Going deeper adds a page; moving sideways replaces the current one; going up steps back when that page is the one below, otherwise replaces.
- Pros: Back always steps up one level, never rewinds sideways hops; works for every future guide from the registry (ADR 0011).
- Cons: a small client-side helper that sees every in-app link click.

## Decision

- `lib/app-nav.ts` holds the rules (`navLevel`, `navKind`, tested). `components/app-history.tsx` (mounted once in the root layout) remembers this tab's pages in sessionStorage and routes in-app link clicks through them: push, replace, or a real `history.back()`. Website pages (homepage, guide about pages, login) are left alone.
- Login and the welcome questions now replace themselves, so Back never returns to the login curtain.
- A black **🏠 Home** pill on every app screen (the shared page header and Today) goes to the KYA KARU homepage (`/`). Going up, it steps back when the homepage is the page below, so it never stacks either.

## Consequences

- From inside Bunty (Dates & target, graph, setup…), Back → Bunty's main page → homepage.
- A page opened directly by link (nothing below it) can't change what Back does at the very first step: the browser leaves the site as usual.
- Moving between top tabs (Home, Ask Sheru, Squad, Me) doesn't pile up history.

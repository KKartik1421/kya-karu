# 0032: Offline and installable without a PWA library

**Status:** Accepted (point 3, where the install option sits, changed by [0033](0033-reminders-without-push-server.md))
**Date:** 2026-12-19
**Changes:** the PWA row of [0003](0003-initial-tech-stack.md) (planned Serwist). Builds on [0002](0002-platform-pwa-first.md) (PWA first) and [0017](0017-local-first-storage.md) (data on the phone).

## Context

Hostel Wi-Fi is patchy. The student's data already lives on the phone (ADR 0017), but the app's screens and code were still loaded from the server, so with no internet nothing opened. Phase 1 also promises an installable app (home-screen icon, opens full screen) without the Play Store.

## Decision

1. **A hand-written service worker**, served by a route at `/sw.js` (`apps/web/app/sw.js/route.ts`) so it controls the whole app and gets a new version on every build. Registered only in production builds; on the dev server any old worker is removed so edits always show.
   - **On install it saves every screen** (`lib/offline-pages.ts`) and the files each screen needs (`/_next/static/…`, found in the page's HTML), plus icons and the manifest. A test checks that list against every `page.tsx`, so a new screen can't be forgotten; feature home routes come from the registry (ADR 0011).
   - **Pages: network first, 4 s timeout**, then the saved copy, then `/offline` ("No internet, no tension", with links to what does work). Opening a page online refreshes its saved copy.
   - **Static files: kept once fetched** (their names change when their content does). After an update, files no saved page uses are deleted, so storage doesn't grow on cheap phones.
   - **`/api` is never touched.** Next's in-app page data (RSC requests) goes to the network only; when that fails, Next falls back to a full page load, which the worker serves from the saved copy.
2. **Manifest** (`app/manifest.ts`): PNG icons 192/512 plus a maskable 512 and an Apple touch icon (indigo with a bold "?", made once from one SVG with sharp), portrait, `en-IN`, and long-press shortcuts built from the feature registry plus "Ask Sheru".
3. **Install card** on Home and Me: one-tap install where the browser offers it (Chrome / Edge on Android and desktop), "Share → Add to Home Screen" steps on iPhone, menu steps elsewhere. Hidden once installed; "Not now" hides it for 14 days.
4. **Offline pill** at the top ("📴 Offline · sab phone pe saved hai", then "✅ Net aa gaya"). Photo reading says "No internet" up front instead of a generic error; chat already falls back to phrases.

## Options considered

| Option | Why not |
|---|---|
| Serwist (planned in ADR 0003) | Adds build configuration and a dependency to keep up to date for what is ~120 lines of our own code, and we need control over the offline list (registry + test). Can revisit if push or background sync get complicated. |
| next-pwa | Unmaintained, webpack only. |
| Cache-first pages | Fast, but a student could see an old timetable screen after an update until a second reload. Network first with a short timeout gets fresh screens on good Wi-Fi and the saved ones on bad. |
| Save pages only as they're visited | A student who never opened the leave planner online couldn't open it offline. Saving all ~19 screens up front is small (a few hundred KB of shared files). |

## Consequences

- Offline only works after the app has been opened once online (the worker installs then).
- iPhone: installing needs Safari's Share menu; there is no install prompt. Storage there can be cleared by iOS after weeks unused, which ADR 0017 already notes.
- The production preview (`web-prod` in `.claude/launch.json`, port 3001) is how to test this; see workflows.

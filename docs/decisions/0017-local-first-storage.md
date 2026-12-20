# 0017 — Phase 1 data stored on the device first (localStorage), server later

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Claude (delegated tech choices)

## Context

The setup screens (semester, subjects, period timings, timetable, holidays) and daily marking need to save data now. ADR 0003 planned IndexedDB via Dexie plus Supabase for sync. There is no sign-in or server yet, and the founder wants to see and try the screens.

## Options considered

- **Supabase now:** needs accounts, auth, schema and network for every tap; slows down UI work; doesn't work offline.
- **IndexedDB via Dexie now:** right for large data and a sync queue, but asynchronous everywhere and more code before anything is visible.
- **localStorage behind a small store (chosen for now):** synchronous, zero dependencies, works offline, plenty for one student's semester (a few hundred marks is tens of KB).

## Decision

- All Phase 1 student data lives in one versioned JSON document in `localStorage` (`kyakaru:v1`), read and written through a single store module in `apps/web/lib/store.ts` (React `useSyncExternalStore`).
- Screens never touch `localStorage` directly, so the store can move to Dexie and then sync with Supabase without changing the screens.
- The document has a `version` field; loading an older version runs a migration step.

## Consequences

- Data stays on one device and browser until sign-in and sync arrive; clearing site data deletes it. The Me screen will offer a JSON export as a safety net.
- Moving to Dexie + Supabase (with its own ADR) happens when sign-in is built.

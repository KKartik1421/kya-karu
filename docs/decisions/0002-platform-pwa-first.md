# 0002 — Platform: web app (PWA) first

**Status:** Accepted; its mobile-first design bullet is superseded by [ADR 0020](0020-web-first-mobile-app-paused.md) (web-centric design)
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

KYA KARU's users are hostel students who live on their phones, often low-end Android devices on patchy hostel Wi-Fi or mobile data. We need to choose which platform the MVP ships on first. The MVP is attendance tracking, expense tracking and the "Kya Karu?" chat.

## Options considered

### Option A — Native / cross-platform mobile app first (e.g. React Native, Flutter)
- Pros: best device integration (SMS reading for UPI spends, reliable push notifications, home-screen presence); feels like a "real app".
- Cons: app-store review and release cycles slow down iteration; users must install before trying; separate build tooling; slower MVP.

### Option B — Web app as a Progressive Web App (PWA) first
- Pros: one codebase reaching every phone and laptop; shareable by link (spreads easily through WhatsApp groups); no store approval, so we ship fixes instantly; installable to home screen; works offline with a service worker; fastest path to MVP.
- Cons: no access to SMS, so automatic UPI spend capture is not possible from the PWA; push notifications on iOS only work for installed PWAs; less "native" feel.

### Option C — Both at once
- Pros: covers every user.
- Cons: doubles the work before we know what students actually use.

## Decision

Build the MVP as a **mobile-first, installable PWA**. A native or wrapped mobile app is revisited later, mainly for features that need device access.

## Consequences

- UI is designed **mobile-first**; desktop is a secondary layout.
- **Offline support is required:** attendance and expense entry must work without network and sync later.
- **Auto UPI/SMS expense capture is deferred** to a future native app; the MVP uses fast manual entry (and later, options like pasting/forwarding SMS text or parsing bank statements).
- Reminders (classes, deadlines, budget) use **web push**; we must handle iOS's installed-PWA requirement and offer a fallback (e.g. in-app daily brief).
- The frontend framework chosen in the tech-stack ADR must have good PWA support (service worker, web manifest, offline storage).
- Keep business logic in a backend/API that a future native app can reuse.

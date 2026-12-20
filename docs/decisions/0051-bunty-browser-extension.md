# 0051 — Bunty in the whole browser: a tiny reminder-only extension

**Status:** Accepted (built, not published). The reminder list is superseded by [ADR 0052](0052-bunty-extension-three-reminders.md).
**Date:** 2026-12-20

## Context

The founder wants Bunty to act as a reminder everywhere, not only inside the KYA KARU tab: *"whenever an important date, trip date, exam date, any date, or you are missing your class comes up, Bunty just pops up at the corner of your browser screen and says you have to go to class… If you have to make a Chrome extension for that, you can make it."* And: *"make sure it doesn't consume a lot of RAM… it's just a reminder, not chat. If the user wants more details, they go to the website."* Nothing is published yet; it ships with the Phase 1 launch.

Today Bunty's pop-ups and reminders only run while KYA KARU is open ([ADR 0033](0033-reminders-without-push-server.md)); the calendar file covers some reminders when it's closed. A website on its own can't run when closed: that needs Web Push (a server and sign-in, not built yet) or a browser extension.

## Decision

A **Manifest V3 browser extension** in `extensions/bunty/` (Chrome and Edge), reminder-only:

- **The app builds the list.** `buildBrowserFeed()` (`apps/web/lib/browser-feed.ts`, pure, tested) makes up to 80 reminders for the next 7 days from the same numbers as the app: a morning line for each class day ("Aaj 4 classes: 2 zaroori…"), each **must-go class** 15 minutes before ("DBMS 09:00 baje: jaana padega ⏰"), the evening "mark today's classes", the evening before each exam or paper, the evening before a trip, and ticket booking / Tatkal mornings. Nothing when Bunty is off; his language setting is used.
- **Handing it over.** `BrowserBunty` (mounted in the app layout) does nothing until the extension says hello on the page; then it posts the list to the page (`window.postMessage`, same origin) whenever the data changes (debounced). The extension's content script runs **only on the KYA KARU site** and passes the list to its worker.
- **Light by design.** The worker stores the list in `chrome.storage.local` and sets one `chrome.alarms` alarm per reminder. Chrome unloads the worker between alarms, so it uses no memory while you browse. At each alarm it shows a system notification (the screen corner on Windows) with **More details →**, which opens the right KYA KARU page. Must-go classes, exams and booking stay until dismissed. No network calls, no other sites read, no data leaves the device.
- **Popup.** What's coming up, Quiet 1 hour / Quiet today / Wake Bunty, a test reminder, Open KYA KARU.
- **In the app.** Bunty's settings show "Bunty in your whole browser": On when the extension is connected, otherwise what it does and that it comes with the launch.

## Options considered

- **Web Push from a server.** Works even with the browser closed and on phones, but needs sign-in, a server, a push service and storing reminder data off the device. Later, with sign-in; the extension doesn't block it.
- **A content script on every site showing an in-page toast.** Looks closer to Bunty's own pop-up, but injects code into every tab the student opens: more memory, more permissions ("read all sites"), more privacy worry. Rejected.
- **The extension reads the app's storage itself and redoes the maths.** Would copy the attendance maths into the extension and drift from the app. Rejected: the app computes, the extension only rings.
- **A persistent background page.** Not allowed in MV3 and wastes memory. Rejected.
- **Cookies keeping Bunty alive.** Cookies only store data; they can't run anything when the site is closed. Not possible on its own.

## Consequences

- With the extension, reminders ring in any tab and with KYA KARU closed, as long as the browser is running. The list covers 7 days; opening KYA KARU refreshes it.
- Not published: load it unpacked (`chrome://extensions` → Developer mode → Load unpacked → `extensions/bunty`). Before the store: add the real site to `content_scripts.matches`, proper icon sizes and a store privacy note.
- Phones get the same later through Web Push, not the extension.
- Students learn it exists from a "Bunty in your browser" card on the homepage (section `#extension`) and the Me page, plus the row in Bunty's settings.

# 0034: "Share to KYA KARU" on Android with the Web Share Target

**Status:** Accepted
**Date:** 2026-12-19
**Builds on:** [0032](0032-offline-and-installable.md) (installable app, service worker), [0025](0025-photo-reader-chain-own-keys-files.md) (photo reading), [0029](0029-exam-trip-predictor-design.md), [0030](0030-college-calendar-and-local-holidays.md)

## Context

Timetables, date sheets and college calendars reach students on WhatsApp. Saving the photo, opening KYA KARU, finding the upload screen and picking the photo is four steps too many. Phase 1 promises that on Android the installed app shows up in the share menu (spec §4.1, point 3).

## Decision

- **Manifest `share_target`:** POST, multipart, one `file` (photos, PDF, Excel, Word, CSV, text) plus `title` / `text` / `url`. Android lists KYA KARU in the share menu once the app is installed.
- **The service worker catches `POST /share-target`**, keeps the file (and any text) in a small `kk-shared` cache, and opens `/share`. A route handler at `/share-target` covers the case where the worker isn't running yet: it opens `/share` with "nothing came through" and links to normal upload.
- **`/share` screen:** shows what came in (photo thumbnail, or file type and size) and Bunty asks "Ye kya hai?": **Class timetable**, **Exam schedule** or **College calendar**, with Bunty's guess first (from the file name and text: "date sheet", "mid sem" → exams; "academic", "holiday" → calendar). Exams and calendar need a semester first; plain text can't be a timetable (no photo or file). "Abhi nahi, hata de" throws it away.
- **The chosen screen takes the file** (`?shared=1`, `useSharedHandoff`) and reads it exactly like a file picked inside the app: same free on-phone reading for Excel / Word / CSV / computer-made PDFs, same AI reader for photos, same Check-it step, nothing saved until confirmed. Shared text goes into the paste box. The shared copy is deleted as soon as it's taken.
- **Upload screen tip:** "Android tip: share the photo from WhatsApp or Gallery straight to KYA KARU".

## Options considered

| Option | Why not |
|---|---|
| Share straight into the timetable reader (no "what is it?" step) | The same share menu brings date sheets and college calendars; guessing wrong would show the wrong Check-it screen. One tap with Bunty's guess first is quicker than fixing a wrong guess. |
| GET share target (text and links only) | Can't carry files, which is the whole point. |
| Keep the shared file in IndexedDB | The Cache API is already used by the worker, stores a file as-is, and needs no extra code. |

## Consequences

- Android only (Chrome / Edge / Samsung Internet), and only once installed. iPhone has no web share target; iPhone users upload from inside the app as before.
- The share screen and the share entry work offline (the screen is saved with the others); reading a photo still needs internet, files don't.

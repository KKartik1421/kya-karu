# 0023 — Timetable from a photo with Claude, confirmed by the student

**Status:** Accepted, amended by [ADR 0025](0025-photo-reader-chain-own-keys-files.md) (reader chain, own keys, files without AI)
**Date:** 2026-12-19
**Deciders:** Project founder (feature), Claude (implementation choices)

## Context

The founder: students should be able to upload a photo of their timetable, "and you set it all up and just confirm with the user: this is what I extracted from the photo." Timetables come as notice-board photos, screenshots and WhatsApp forwards, often with merged lab cells, codes with a legend, and times without AM/PM.

## Options considered

### Option A — On-device OCR (e.g. Tesseract)
- Pros: free, private.
- Cons: reads characters, not tables; merged lab cells, legends and 12-hour times would need a lot of hand-written logic, and accuracy on blurry phone photos is poor.

### Option B — Claude vision with a fixed output shape (chosen)
- Pros: reads the table's meaning (labs spanning periods, legends, afternoon times); structured outputs give a checked JSON shape.
- Cons: the photo leaves the device for one request; costs money per photo; needs a server route and credentials.

### Option C — Ask a human (CR) to type it
- Cons: slow; this is the job we're automating.

## Decision

- **Server route** `apps/web/app/api/timetable-photo/route.ts` calls **Claude Opus 5.5** (`claude-opus-5-5`, ADR 0004's default) through the official `@anthropic-ai/sdk`, with **structured outputs** (Zod schema in `apps/web/lib/photo/schema.ts`), effort `medium`, and **server-side refusal fallbacks** (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`). Refusals and unreadable photos return friendly errors.
- **The phone shrinks the photo** to ≤1600 px JPEG before upload (fast on hostel Wi-Fi). KYA KARU stores no photo; a privacy note says it is sent to Anthropic once.
- **Nothing is saved until the student confirms.** The review screen shows the photo beside every extracted subject and class; every row can be edited, added or deleted; clashes and bad times block saving.
- **Conversion is pure and tested** (`apps/web/lib/photo/convert.ts`): matching existing subjects (so marks are kept), building period timings and breaks from class times, giving multi-period labs their weight, and **replacing the timetable from today** when attendance is already marked, so past records stay.
- A **demo** (sample photo + sample result) lets anyone try the flow without uploading or spending.

## Consequences

- The server needs Anthropic credentials (`ant auth login` locally, or `ANTHROPIC_API_KEY` on the host). Without them the screen says photo reading isn't switched on and offers the demo or typing.
- Each real photo costs one Opus call; we'll measure accuracy and cost on real timetables before considering a cheaper model (founder's call).
- Agent doc: [docs/agents/timetable-photo-reader.md](../agents/timetable-photo-reader.md).

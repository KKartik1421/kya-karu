# 0063 — Photos are read on the phone; the owner's AI key is removed

**Status:** Accepted
**Date:** 2026-12-26
**Deciders:** Founder ("remove my AI key… if you find an LLM already trained to read text from images, fine; if not, the user pastes their own key and the app guides how"); details by Claude

Changes the reader order of [ADR 0025](0025-photo-reader-chain-own-keys-files.md). The AI chain in it stays as the backup.

## Context

Photos of timetables, date sheets and college calendars were read by an AI on the founder's key. That costs the founder as students join, needs the internet, and sends the photo away. The founder asked for a ready-trained reader, with our code turning its text into a table.

## Options considered

### Option A — Tesseract on the phone (open source, already trained)
- Pros: free with no limit, no key, the photo never leaves the phone, works offline after the first use, no company can change its free plan.
- Cons: reads words, not tables, so we must find the table ourselves; about 7 MB to download once; weak on blurry photos.

### Option B — another company's free AI plan (Groq, Mistral, OpenRouter)
- Pros: better on messy photos.
- Cons: still one key shared by every student, with small daily limits (OpenRouter: 50 a day), and free plans change. Same problem as before.

### Option C — only the student's own key
- Pros: nothing to build.
- Cons: a student with no key can't use photos at all.

## Decision

**A first, C as the backup.** The phone reads every photo. If it isn't sure enough, or finds no table, the screen says so and offers a better photo, typing, or the student's own AI key with a step-by-step guide. "Always use my key first" still skips the phone reader. The founder's Gemini key is removed from the settings.

How it works (`apps/web/lib/photo/`):
1. `table-image.ts` evens out the light, straightens the photo, finds the ruled lines and boxes (lines may lean or bend a little), and cleans dark header cells. It runs in `table-worker.ts`, off the main thread.
2. `ocr.ts` gives the page and each dark cell to Tesseract (`tesseract.js` 7) and puts the words back into their boxes. Average sureness under 65 of 100 means "can't read it".
3. `grid.ts` (`tidyPhotoRows`) names smudged days from the ones around them and fills a smudged time from its neighbours. A time it still can't know is **asked, never guessed**: filled once, it applies to every class in that period.
4. The student checks everything before saving, as before. "Lots wrong? Read it with AI" is one tap away.

The reader's files are copied from `node_modules` to `public/ocr/7` by `next.config.ts` and served from our own site. The security policy gains `'wasm-unsafe-eval'`, which allows WebAssembly only, not general code.

## Results

| Picture | Result |
|---|---|
| Clean screenshot; days across the top; photo; angled photo (made samples) | 21 of 21 classes, each |
| Small, low-quality sample | 19 of 21 |
| Real class timetable with a dark header | all 22 classes on the right day; 2 smudged times asked |
| Real date sheet, straight | all 15 papers with dates and times |
| Real date sheet, angled, two tables | 5 of 6 papers of the first table (one title cut short, one code misread, one time missing); the second table missed |
| Real timetable, blurry and angled | refused, sent to the backup |

About 3 seconds on the founder's laptop in the real screen, longest pause 66 ms. The founder's photos were used for testing on this computer only and are not in the project.

## Consequences

- Photo reading costs nobody anything and no student needs a key for a clear photo.
- **Bunty's AI chat is off too** (it used the same key) until a student adds their own. His phrases are unaffected.
- A cheap phone will be slower than the laptop; not measured yet.
- English print only. Handwriting and Hindi print go to the backup.
- Major upgrades of `tesseract.js` need the folder number in `next.config.ts` and `ocr.ts` changed together.

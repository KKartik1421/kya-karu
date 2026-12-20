# 0025 — Photo reader chain, students' own AI keys, and file import without AI

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder (who pays and when), Claude (implementation)
**Amends:** [ADR 0023](0023-timetable-photo-claude.md) (one reader → a chain; files read without AI)

## Context

ADR 0023 read timetable photos with Claude on KYA KARU's own account. The founder asked:
- What happens if that account runs out or is closed? There should be a free default, and students must never have to leave the app.
- Students who have Gemini, ChatGPT, DeepSeek or any other AI should be able to use their own key.
- PDF, Word and CSV timetables should work too.
- **Cost:** the founder pays while the app is being tested. Once it's public, **neither the founder nor Claude pays**: reading photos is billed to the student's own key, or done free.

Facts checked on 2026-12-19:
- A chat subscription (ChatGPT Plus, Gemini, Claude Pro) is not an API key; apps can't use it.
- Google's Gemini API has a free plan, and **on the free plan Google may use the content to improve its products** (paid plan: not used). Google's docs say not to put keys in web pages; calls should go through a server.
- Gemini, OpenAI and DeepSeek all accept the OpenAI chat format with an image (`image_url` data URL). DeepSeek lists vision for `deepseek-flash` only. No AI provider is free without limits.

## Options considered

### Readers
- **One paid reader (ADR 0023 as is):** breaks for everyone the day the account runs out.
- **Train our own model:** needs thousands of labelled photos and ML work; far more cost than a few rupees per photo.
- **On-device text recognition (e.g. Tesseract):** free and private but weak on tables, a ~15 MB download for low-end phones. Kept as a possible later fallback; the table reader below can be reused for it.
- **A chain (chosen):** KYA KARU's Claude → KYA KARU's free Gemini key → the student's own key, each switchable.

### Where the student's key is used
- **Called straight from the browser:** the key never touches our server, but providers' browser support (CORS) is unclear and Google advises against keys in web pages.
- **Stored on our server:** easier, but we'd be holding students' secrets.
- **Kept on the student's device, sent with the one request, used and forgotten by our server (chosen).** Only four fixed provider addresses can be called, so the server can't be pointed anywhere else.

### Files
- **Send every file to AI:** costs money for files that already contain text.
- **Read tables on the device (chosen):** Excel (`read-excel-file`), Word (`mammoth`), CSV (own parser), and computer-made PDFs (`pdfjs-dist`, rebuilding the table from word positions). Only photos and scanned PDFs go to AI.

## Decision

1. **Reader chain** in `apps/web/app/api/timetable-photo/route.ts`:
   - KYA KARU's readers from `PHOTO_READERS` (default `claude,gemini`): Claude with the server's Anthropic credentials, then Gemini with `GEMINI_API_KEY` (free plan).
   - Then the student's own key, if added (or first, if they ticked "use my key first").
   - A photo that isn't a timetable stops the chain (no point paying twice); out of credit, wrong key, busy or refused moves on.
2. **Turning paid reading off:** `PHOTO_READERS=none` (planned for the public launch). `PHOTO_FREE_LIMIT=N` gives each device N photos on KYA KARU's readers; until sign-in exists it's counted on the device, so it's easy to get around.
3. **Own key** ("Use your own AI", `components/ai-key-sheet.tsx`): Google Gemini (free key), ChatGPT/OpenAI, Claude/Anthropic, DeepSeek. Stored only on the device (`kyakaru:aikey`, apart from the attendance data), sent over HTTPS with each photo, never stored or logged by our server. Model name editable, since names change.
4. **Files without AI:** Excel `.xlsx`, Word `.docx`, CSV/TSV and text PDFs are read on the phone, free, nothing sent anywhere (`lib/photo/files.ts`, `lib/photo/grid.ts`). Merged lab cells become one long lab; a legend gives full subject names. Old `.xls` asks the student to re-save as `.xlsx`.
5. **Clear messages:** "KYA KARU's photo reader is off right now" (with "Use my own AI key", "Upload Excel, Word or PDF", "Type it in"), "Your AI key didn't work", "Your AI key is out of credit", "The AI is busy". The review screen says who read it ("free, no AI used" / KYA KARU's reader / free backup (Google Gemini) / your own key).

## Consequences

- The app keeps working when the founder's account runs out: only photo reading is affected, and students have three other ways in.
- Privacy is stated on screen: files stay on the phone; photos go once to the AI that reads them; Google's free plan may use them.
- Providers' model names and terms change. Defaults live in `lib/photo/providers.ts`; check them before launch. The OpenAI and DeepSeek paths are built from their docs but **not yet tried with a real key**, nor is the Gemini path.
- A "first photos free" limit that can't be bypassed needs sign-in (later phase).
- **Backup models (added after the first real test, 2026-12-19):** Google answered "This model is currently experiencing high demand" (503) for `gemini-helium`. Busy answers now count as "busy", not "failed", and each key tries its provider's backup models before the chain moves on (Gemini: `gemini-3.5-flash-lite`; `PHOTO_GEMINI_MODEL` takes a comma-separated list). A key that is refused or out of credit is not retried with other models.

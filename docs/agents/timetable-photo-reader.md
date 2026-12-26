# Timetable photo reader (part of Bunty's agent)

Turns a photo, screenshot or file of a class timetable into subjects and weekly classes, which the student then checks and confirms ([ADR 0023](../decisions/0023-timetable-photo-claude.md), [ADR 0025](../decisions/0025-photo-reader-chain-own-keys-files.md)).

**The AI is Bunty's eyes, nothing more:** it turns a picture into rows. Everything after that (matching subjects, the "Check it" screen, the maths, suggestions) is our own code and uses no AI.

## 1. Purpose

"Snap your timetable and Bunty fills it in." Saves the ~3 minutes of typing and the mistakes that come with it.

## 2. Inputs

One image. The phone reads its own copy (≤2200 px), which goes nowhere. Only for an AI reader is a JPEG (≤1600 px) sent, and no other student data.

## 3. Readers, in order (no tools; one call per reader)

| # | Reader | When | Who pays |
|---|---|---|---|
| 0 | **On the phone, no AI**: Excel, Word, CSV, text PDF (`lib/photo/files.ts` → `lib/photo/grid.ts`) | Any file with text in it | Nobody |
| 0b | **On the phone, no AI service**: photos and scanned PDFs, Tesseract + our table finder (`ocr.ts`, `table-image.ts`; [ADR 0063](../decisions/0063-photos-read-on-the-phone.md)) | Every photo first, unless "use my key first" is on. Under 65/100 sure, or no table: next reader | Nobody |
| 1 | KYA KARU's Claude (`claude-opus-5-5`, structured output) | `PHOTO_READERS` includes `claude` and the server has Anthropic credentials | KYA KARU |
| 2 | KYA KARU's Gemini (`gemini-helium` via Google's OpenAI-compatible endpoint) | `GEMINI_API_KEY` set | Free plan (Google may use the photo) |
| 3 | The student's own key: Gemini, OpenAI (`gpt-6-luna`), Claude, DeepSeek (`deepseek-flash`) | Student added a key (or ticked "use my key first") | The student |

Code: `app/api/timetable-photo/route.ts` (chain), `lib/photo/readers.ts` (calls), `lib/photo/providers.ts` (fixed addresses and default models).

## 4. Prompt design

Prompt in `apps/web/app/api/timetable-photo/route.ts`. It asks for:
- every subject with name, printed code and type (theory / lab / tutorial), using a legend if present;
- one row per class (Mon–Sat) in 24-hour time, treating afternoon times without AM/PM as PM, and **one row per lab** spanning several periods;
- to skip breaks, lunch and free periods; to take the first option when a cell lists batches, and say so in `note`;
- `readable: false` when it isn't a timetable; and **never to invent classes**.

Output shape: Zod schema `ExtractedTimetable` in `apps/web/lib/photo/schema.ts`. Claude enforces it with structured outputs (`client.beta.messages.parse` + `zodOutputFormat`); the OpenAI-format readers get the same prompt plus an example JSON reply (`JSON_REPLY` in `lib/photo/prompt.ts`), and their reply is pulled out of any ``` fences and checked with the same schema. OpenAI and DeepSeek also get `response_format: json_object`; Gemini's compatible endpoint doesn't document it, so it isn't sent.

## 5. Model choice

`claude-opus-5-5` (the project default, ADR 0004), effort `medium`. Reading a messy table is a vision + reasoning task; a cheaper model is the founder's call once accuracy is measured on real timetables. Server-side refusal fallback is on (`fallbacks: "default"`).

## 6. Guardrails

- **Nothing is saved without the student's confirmation**; every row is editable, and clashes or bad times block saving.
- The photo is not stored by KYA KARU; the screen says it goes to Anthropic once.
- Existing subjects are matched by code or name so their marks are kept; with marks already present, the new timetable starts **today** and the old one ends yesterday.
- Errors (no credentials, unreadable, refused, too big) show a friendly message with "Try the demo" and "Type it in instead".

## 7. Evaluation

- Reader chain tests (`app/api/timetable-photo/route.test.ts`, 9): order, fallbacks, readers switched off, free-photo limit, "my key first", wrong key / no credit messages, stopping on a non-timetable.
- Table reader tests (`lib/photo/grid.test.ts`, 13; `files.test.ts`, 3): 12-hour times, merged labs, breaks, two options in a cell, legends, days across the top, rebuilding a table from PDF word positions, CSV quoting.
- Browser check 2026-12-19: sample Excel (merged lab), Word, CSV-style and PDF files all gave 25 classes with the 3-period lab as one class; a photo with no reader available showed "KYA KARU's photo reader is off right now".
- Unit tests (`apps/web/lib/photo/convert.test.ts`, 7 tests): time padding, subject matching, unknown subjects kept, clash and bad-time detection, periods + breaks + lunch from class times, filling a 3-hour lab with periods (counted as one class, ADR 0026), and keeping past attendance on replace.
- Demo flow checked in the browser at desktop and phone size, including a real save.
- **First real reads, 2026-12-19 (founder's free Gemini key):** a printed-style test timetable (6 days, 30 classes, 3 three-period labs, a lab cell listing two batches, BREAK/LUNCH columns, a LIB period). `gemini-helium` was busy (503) both times; `gemini-3.5-flash-lite` answered in about 30 s. **Right:** all 30 classes on the right days and times, codes, rooms, breaks/lunch/LIB skipped, the two-batch note. **Wrong:** every three-period lab ended one period early (3:10 instead of 4:00), even after a clearer prompt; the student fixes it on the Check it screen. First run also put lab names in the code field (now cleaned in `toDraft`).
- **First real college photo, 2026-12-19:** the founder's B.Tech IT 4th-semester notice-board photo (taken at an angle; 8 period columns with times like "2:10-3:10" and no AM/PM; a BREAK column; two 4-period merged lab cells reading "DBMS LAB/OOPM LAB"; a legend with full names and an instructors list). `gemini-helium` answered in ~54 s. **22 of 22 classes correct** (days, 12-hour → 24-hour times, the 4-period labs as 13:10–17:00), all 7 subjects with full names from the legend, instructors ignored, empty cells skipped, and a note naming both lab options. The second lab (OOPS Lab) was offered as a choice on Check it.
- **Not yet done:** Claude, OpenAI and DeepSeek real calls; more colleges' photos (handwritten, blurry, rotated) (needs credentials and the founder's OK to spend). Plan: 15–20 real photos (notice board, screenshot, WhatsApp forward, handwritten), scoring subjects found, class rows correct, and lab spans.

## 8. Build history

- **2026-12-19:** First version: route, schema, review screen with the photo side by side, demo, conversion + tests. Found and fixed during the check: a lab whose later hours had no period counted as 1 instead of 3; the timetable editor showed old and new classes together after a mid-semester replace.
- **2026-12-19 (later):** Reader chain with a free Gemini backup and students' own keys; Excel/Word/CSV/PDF read on the phone without AI; clear messages when a reader is off or a key fails (ADR 0025). Found by the tests: an empty `PHOTO_FREE_LIMIT` counted as "0 free photos" and switched KYA KARU's readers off.
- **2026-12-19 (first real test):** Gemini's busy (503) answers now mean "busy" and trigger a backup model; prompt is clearer about merged lab cells and repeated codes; codes equal to the name are dropped in `toDraft`. Lab end times are still one period short on the lighter model.
- **2026-12-19 (labs):** a lab now counts as one class, however many periods it spans (ADR 0026). The reader keeps its real times; the student can raise the count in the class editor.
- **2026-12-19 (exam schedules, ADR 0029):** a second document type. `doc: "exams"` uses `EXAM_PROMPT` and the `ExtractedExams` shape (readable, note, kind mid/end, papers with date YYYY-MM-DD, subject, time; year 0000 when not printed, filled in from the semester). Same reader chain, own keys and free-photo count. The file reader also finds date tables (`importFile(file, 'exams')`), and Excel dates now come through as dates instead of times. Not yet tried on a real exam photo.
- **2026-12-19 (college calendars, ADR 0030):** a third document type. `doc: "calendar"` uses `CALENDAR_PROMPT` and `ExtractedCalendar` (entries with from/to/kind/name/follows, semesterStart, lastTeachingDay; year 0000 when not printed, placed nearest the semester on the device). The prompt skips events that don't stop classes. Files and pasted text are read on the phone by `lib/college-calendar.ts` with no AI. Error messages moved to `lib/photo/messages.ts`, shared by every reader screen. Not yet tried on a real calendar photo.

# Bunty 🐓: the attendance guide

Bunty is the face and voice of Phase 1 (attendance & classes). Today he is **rule-based** ([ADR 0022](../decisions/0022-active-bunty.md), [ADR 0027](../decisions/0027-bunty-phrases-and-voice.md)): every number comes from tested code in `packages/core`, and Bunty picks the words. He understands about 60 common phrases (typed or spoken) in English, Hindi and Hinglish without any AI. For everything the phrases miss, an AI helper works out which phrases the student meant (ADR 0028). His public page is `/guides/bunty` (ADR 0039): keep its "can / can't see" lists in step with this doc.

## 1. Purpose

- React the moment a student bunks, plans to skip, or attends: "I think you should go 🙏" / "Mujhe lagta hai तुझे जाना चाहिए".
- Give a one-line brief for today on demand (Ask Bunty button).
- Suggest go / your call / can skip for each class, and a whole-day plan.
- Understand what students type or say ("aaj sir nahi aaye", "पहली दो नहीं गया, बाकी गया", "25 को छुट्टी है") and act on it at once, with Undo.
- Stay in his lane: attendance, classes, timetable, holidays. Other topics go to Sheru once he exists.

## 2. Inputs

- Per-subject attendance numbers (`AttendanceInput`: attended, held, remaining, the student's **target**, `relaxed` for lenient professors).
- The college minimum, the emergency-bunk reserve, and per-class flags (⭐ test / viva).
- Bunty settings: mode (`active` | `asked` | `off`) and language (`hinglish` | `english`), stored in the device document.

## 3. Tools (code, not LLM tools yet)

| Function | Where | Returns |
|---|---|---|
| `reactToSkip`, `reactToGo` | `packages/core/src/attendance/reaction.ts` | A reaction code: below-college, below-target, must-go, uses-reserve, fine, relaxed, back-above-college, back-above-target |
| `suggest`, `recommendDay`, `planDay` | `packages/core/src/attendance/maths.ts`, `dayplan.ts` | Verdict + reason per class; day plan outcomes |
| `reactionForMark`, `reactionForPlannedSkip` | `apps/web/lib/bunty-react.ts` | The reaction for a specific mark or planned skip, judged as if the class weren't decided yet |
| `reactionLine`, `buntySays` | `apps/web/lib/bunty.ts` | Bunty's words in Hinglish or English |
| `buntySay` | `apps/web/lib/bunty-bus.ts` | Shows a pop-up, respecting the mode |
| `understand`, `normalise`, `resolveMarks`, `resolvePlan` | `packages/core/src/attendance/phrases.ts` | What a sentence means: mark / plan / calendar / ask / help / greeting / thanks / undo / unknown, with dates and which classes |
| `buntyReply`, `replyLanguage`, `EXAMPLES` | `apps/web/lib/bunty-chat.ts` | Bunty's chat answer from core's numbers, the change to make (applied with Undo), in the student's language, 3–4 ways of saying each thing |
| Chat screen | `apps/web/app/(features)/attendance/chat/page.tsx` | Typing, 🎤 (browser speech-to-text, hi-IN / en-IN), quick chips, phrase guide, Undo |

## 4. Voice (prompt design for the rule-based version)

A chill senior who is honest with numbers. Hinglish by default, Roman script with a Devanagari punchline for the strongest warning.

| Situation | Hinglish | English |
|---|---|---|
| Skip drops below college | Mujhe lagta hai तुझे जाना चाहिए 🙏 · "OS 64% pe aa jayega, college ke 75% se neeche…" | I think you should go 🙏 · "OS drops to 64%, below the college's 75%…" |
| Below own target only | Tere target se neeche | Below your own target |
| Comfortable skip | Chill, ye chalega 😎 | Chill, this one is fine 😎 |
| Lenient professor | Chill prof hai, tension nahi 😎 | Chill prof, no tension 😎 |
| Attending pulls back above | Wapas line ke upar! 🎉 | Back above the line! 🎉 |

### Phrases Bunty understands (chat and voice)

| Kind | Examples (each one is a test in `phrases.test.ts`) |
|---|---|
| Mark today | aaj class nahi hui · आज सर नहीं आए · no class today · aaj sab classes gaya · aaj bunk mara · skipped today · aaj bimaar tha |
| Mark some classes | pehli do nahi gaya, baaki gaya · DBMS gaya, OS nahi · lunch ke baad bunk mara · last class bunk kiya · third class nahi hui · dbms lab nahi gaya |
| Other days | kal class nahi hui (yesterday) · कल सब क्लास गया · yesterday I bunked · monday ko sab gaya |
| Plan | aaj second class jaunga · sirf third class jaunga · आज सिर्फ तीसरी क्लास जाऊँगा · I'll only go to DBMS and CN · lunch ke baad nahi jaunga · kal sirf lab jaunga |
| Calendar | 25th is a local holiday · 25 तारीख को छुट्टी है · kal chutti hai · 5 se 10 tak chhuttiyan hain · winter vacation 20 dec to 2 jan · mid sem exams 15 se 22 feb tak |
| Questions | kitne bunk bache? · meri attendance kitni hai · kal jaun? · can i skip dbms today? · kaunsa subject danger mein hai · 25 se 28 ghar ja sakta hoon? · kitne din chutti le sakta hoon? |
| Attendance given, any reason *(ADR 0061)* | 7 din seminar hai, HOD attendance denge · cultural program 20 se 22 jan tak hai, attendance mil jayegi · pichle 7 din workshop tha, attendance mil gayi |
| Chill mode and starting *(ADR 0061)* | chill mode on · attendance ki parwah nahi · kya rakha hai is class mein (only offers it) · chalo aaj se start kar raha hoon class attend karna · monday se class attend karunga |
| Routine *(ADR 0061)* | iska routine kya hai · kal kaunsi class hai · DBMS ki class kab hai · week ka routine bata |
| Class changes *(ADR 0057)* | OS ka syllabus khatam · CN ki classes khatam ho gayi · Sharma sir 2 hafte chhutti pe hain · DBMS ma'am 5 se 12 tak nahi aayengi · aaj DBMS ki jagah OS hua · आज DBMS की जगह OS हुआ · today OS instead of DBMS |
| Small talk | hi bunty · thanks bro · शुक्रिया · help · undo · galat hai |

Moved into phrases while adding the AI helper: late / proxy ("attendance nahi lagi", "proxy lag gayi"), times ("9 baje wali class"), day ranges ("Monday se Wednesday nahi gaya"), "attend nahi kar paya". Still not covered by phrases (the AI handles them; candidates for the reply tool): what-ifs ("agar kal aur parso bunk karu toh?"), targets ("80% ke liye kitni classes chahiye"), multi-day ranges of marks ("Monday se Wednesday nahi gaya"), times ("9 baje wali class"), teacher names ("Sharma sir ki class"), extra classes ("aaj DBMS ki extra class thi"), timetable changes ("DBMS ab Tuesday ko hai"), exam questions ("exams kab khatam honge"), and feelings ("bahut tension hai").

## 5. Model choice

Phrases: rule-based, instant, free and offline. Voice uses the browser's own speech-to-text.

**AI helper (ADR 0028)** for messages the phrases miss: KYA KARU's Gemini key while testing (light `gemini-3.5-flash-lite` first, then `gemini-helium`), or Claude Opus 5.5 at low effort with structured output and server-side refusal fallback if `CHAT_READERS` includes claude; or the student's own key (Gemini, ChatGPT, DeepSeek, Claude). Prompt in `apps/web/lib/chat-ai/prompt.ts`: the AI returns `{kind: run|answer|off-topic|wellbeing, phrases, reply}` and never edits data itself; phrases are run through Bunty's code. Facts sent: subjects with numbers, the past and next week's classes by date with weekday names, rules, overall; never the student's name.

## 6. Guardrails

- Never calculates; only reads core's numbers.
- The college minimum warning always wins over the student's own target.
- A flagged test/viva is always a must-go, even for a lenient professor.
- Warnings carry **Undo** / **Okay, I'll go**; nothing is changed behind the student's back.
- Mode "Only when I ask" and "Paused" are respected everywhere (no surprise pop-ups).
- Chat changes are applied at once and always come with Undo; Bunty lists exactly which classes he marked. A future day can only be marked No class.
- Calls a plan "safe" only when no subject is already under target.
- AI helper: can only act through phrases; 20 AI messages a day on KYA KARU's key; off-topic answers only on the student's own key (otherwise a suggestion to add one); stress → Tele-MANAS 14416 / 112, checked in code before any AI call; a past-tense message never marks a future day; prompt tells the AI to ignore instructions inside the student's message.

## 7. Evaluation

- Core tests: `reaction.test.ts`, `dayplan.test.ts` (114 core tests in total on 2026-12-19).
- Browser checks (2026-12-19, desktop 1440 and phone 375): bunk below the minimum shows the Hinglish warning and Undo restores the mark; English mode in the day planner offers "Okay, I'll go"; a lenient subject gives "Chill prof"; ⭐ makes the class a must-go.

- Phrase tests: `phrases.test.ts` (98 cases) in core; `bunty-chat.test.ts` (16 cases, incl. the AI helper) and `app/api/bunty/route.test.ts` (8 cases: model order, busy fallback, the 20 limit, own key, errors) in web.
- Real Gemini check (2026-12-19, free key, phone 375): "monday aur thursday dono din sir nahi aaye the" first marked next Monday/Thursday (light model mixed up weeks); after adding weekday names and the past-tense safety net it marked Mon 14 and Thu 17 Dec correctly, tagged "✨ Understood with AI", with Undo. "python ke liye best youtube channel" → off-topic with the 🔑 key button. "exams ki bahut tension" → Tele-MANAS reply with a Call 14416 button.
- Browser check (2026-12-19, phone 375): Hinglish multi-part mark for yesterday, Devanagari "आज सर नहीं आए" then Undo (marks restored), Devanagari local holiday, "kitne bunk bache?", and a spoken-style plan that showed up in the Today planner.

## 8. Build history

- **2026-12-23 (attendance given, chill mode, late start, ADR 0061):** four new kinds of phrase: attendance given for any reason, chill mode, starting to attend, and the routine. In chill mode Bunty answers no number questions and sends nothing; on "aaj se start" he replies with what's gone, what's left, and the way back per subject, or says honestly that the target is out of reach. All numbers come from `comeback()` in core.
- **2026-12-22 (Telegram reminders):** dates and time zones the app sends must really exist, and one student's broken data is skipped instead of stopping everyone's reminders.

- **2026-12-21 (real college life, ADR 0057):** Bunty now knows three things the timetable can't show. **Classes over:** a subject's last class day freezes its %, and Bunty stops planning it (warns if it ended below target). **Teacher on leave:** only that teacher's classes drop out for those days; after a "No class" mark he asks "Sir/Ma'am aage bhi nahi aayenge?" and opens the form filled in. **Swaps:** a slot counts for the subject actually taught, and he offers the other half of the swap. All three in chat with Undo (new intents `ended`, `teacher-leave`, `swap`; "X ki class khatam" with a day means a cancelled class, without one it means classes over). A lenient-prof subject is now fully on its own: out of every overall, planned to the student's own aim (0 = never nags). If a swap names a subject that isn't on that day (e.g. its teacher is on leave), he says so instead of guessing.

- **2026-12-20 (Telegram, ADR 0056):** Bunty reaches phones through a Telegram bot that only reminds and records: the morning plan with his call on each class (🔴 must go · 🟠 go · 🟡 your call · 🟢 can skip), urgent notes and safe bunks; a trip reminder N days before; marking in three taps on one card (which class → kya hua: ✅ ❌ 🚫 ✚ → "Analysis update ho gaya"; whole day ✅ / 🏖️), and a separate warning a few seconds after a 🔴 must-go or ⭐ class is marked bunked. Typed lines get a 👍 and are understood by his phrases when the app next opens. He never chats there. The app does all the maths (`lib/bot-feed.ts`) and applies taps like marks on Today, keeping his call as his advice; he pops up "Telegram se ✅ N classes mark hui".

- **2026-12-19:** Bunty made active (ADR 0022): pop-ups, three modes, two languages, Ask Bunty brief, settings sheet. Added own target (ADR 0021) and exceptions (ADR 0024). Fixed: plural "classs", the day planner calling a subject already below target "safe".
- **2026-12-19 (leave planner):** Bunty's brief and the day planner now plan around saved trips: classes inside a saved leave count as bunked for safe bunks and suggestions (`withPlannedLeave` in core), never for the current %. The leave planner screen gives Bunty's verdict on a trip (go / careful / risky) in Hinglish or English.
- **2026-12-19 (chat, phrases, voice):** `/attendance/chat` with typing and 🎤 (ADR 0027). Phrase understanding in core (85 tests): Devanagari and spoken letter names normalised, positions/first-two/after-lunch/"baaki" scopes, kal by tense, date ranges. Marks apply at once with Undo; plans saved to `dayPlans`; local holidays saved with `local: true`. Found while checking: a past-tense "18th" later than today now means last month; "tomorrow" was being turned into yesterday for marks (fixed); bunk answers and plans no longer call a subject "safe" when it's already under target.
- **2026-12-19 (AI helper, ADR 0028):** messages the phrases miss go to `/api/bunty`; the AI rewrites them into phrases. 20 a day on KYA KARU's key with a counter, own key unlimited and any topic, wellbeing routing, one-time privacy note. Phrases gained ranges, late/proxy, times and "nahi kar paya"; several-day or confusing sentences now go to the AI instead of being guessed. Fixed: "monday se wednesday" marked only Monday; "din kharab gaya … attend nahi kar paya" marked classes as attended; "attendance nahi lagi" was answered as a % question; AI replies came in English for Hinglish messages; "classs".
- **2026-12-20 (homepage and about page updated):** his homepage cards, live section and about page now describe the current app (own targets, week/semester plan, Holidays & exams, risky-trip warnings, 🎤, locked semester reports) and the browser extension, which also gets its own card on the homepage and the Me page.
- **2026-12-20 (extension trimmed, ADR 0052):** the extension now rings only three things: this morning's must-go classes with times, the evening "mark today's classes", and "book your tickets" two days before a trip.
- **2026-12-20 (whole browser, ADR 0051):** a reminder-only Bunty browser extension (`extensions/bunty/`, not published). The app builds his next 7 days of reminders (`lib/browser-feed.ts`: morning line, must-go classes 15 min before, evening mark, exams, trips, booking) in his chosen language; the extension rings them as system notifications in any tab, even with KYA KARU closed, with "More details →". Off mode sends nothing. No chat in the extension.
- **2026-12-20 (Dates & target vs Holidays & exams, ADR 0050):** Bunty checks every trip the moment it's saved: risky → "I don't think you should do that 🚫" (Hinglish: "Mujhe nahi lagta tujhe aisa karna chahiye") with "Know more →" to Leave analysis; careful → "Saved, but careful"; fine → "Trip looks safe ✓". The home-trip planner uses his maths to say how long you can stay after each exam. On Save in Dates & target he says he recalculated and how many safe bunks are left. When the confirmed last day has passed he archives the semester and says so (shown even when he's quiet); past an unconfirmed date he asks once a day. Lab and "other" exams don't feed his exam guess.
- **2026-12-20 (one job per section, ADR 0049):** "ticket kab book karu?" now answers from the next trip saved in Holidays & trips (booking day, Tatkal) and links to its Leave analysis; with no trip it asks the student to add one. "Exams kab hai?" links to the exam dates in Dates & target. Booking reminders follow saved trips only. In Leave analysis Bunty suggests **better dates** for a risky trip (same trip moved first, then the smallest cut) and says when to leave after exams, preferring the student's own exam dates over his guess.
- **2026-12-20 (leave analysis, ADR 0048):** trips are added in the calendar and analysed on Leave analysis, which adds a "going anyway?" plan (exam clash, smallest fix, before/after targets, approved leave). The workspace lists upcoming trips with Learn more, and its week headline mentions a trip instead of "aaram kar". The exam predictor treats a rough exam range as a clue, not official dates. Chat links now say "Open leave analysis".
- **2026-12-19 (exams & trip home, ADR 0029):** new question topics `exams` ("exams kab khatam honge?", "mid sem kab se hai?") and `trip` ("ticket kab book karu?", "ghar kab ja sakta hoon?"), answered from `predictExams` and `bookingPlan` with a link to the plan; always says it's only a prediction until official dates are out. Added to the phrase guide.
- **2026-12-19 (local holidays, ADR 0030):** Bunty asks on Today, a week ahead, whether last year's local holidays are holidays again ("Tue, 22/12 ‘Shaheed Mela’ ki chhutti hai kya is baar bhi?"), Hinglish or English, and confirms the answer with a pop-up. Uploading a college calendar ends with a "College calendar added" pop-up.
- **2026-12-19 (calendar file, ADR 0031):** after the calendar file is made Bunty pops up "Calendar file ready 📆", and Today's tile warns when classes or holidays changed since it was added.
- **2026-12-19 (offline, ADR 0032):** Bunty's phrases, marking, suggestions and pop-ups all work with no internet once the app has opened online once; only the AI helper and voice need the net, and they say so.
- **2026-12-19 (reminders, ADR 0033):** Bunty gives the evening reminder ("Aaj ki classes mark kar 📝" / "Mark today's classes 📝", with the count and a Mark now button) at the student's time if today isn't marked, and ticket reminders the evening before booking opens and on Tatkal morning. Reminders show in every Bunty mode because the student turns them on separately (Bunty settings → 🔔 Reminders). Repeated subjects in his marking replies now show once with a count ("MATHS · No class ×2").
- **2026-12-20 · Quick mic (ADR 0040).** Tapping the floating Bunty opens a small listening panel instead of the chat page; marks apply at once and the class lights up on Today, with Undo. "Present / absent / bunked" with a weekday now means the day just gone. Speech and AI-helper code shared in `apps/web/lib/bunty-voice.ts`.
- **2026-12-20 · Setup review (ADR 0041).** Subjects can carry a teacher; Bunty's phrases match the teacher's name too ("Sharma sir ki class nahi hui" → the subject Sharma sir teaches), ignoring titles like sir, ma'am, Dr, Prof. A subject's own target now feeds his go/skip suggestions for that subject.
- **2026-12-20 · Workspace and semester plan (ADR 0043).** Bunty plans to the last class day; week, month and semester views are slices of one plan. Bunks are spread evenly (a subject's k-th class can be skipped once floor(bunks × k / left) allows) instead of all at once, keeping the reserve aside. His cards take his own colour.
- **2026-12-20 · Week plan (ADR 0042).** Bunty plans the next 7 days (core `recommendDays`): every class gets a suggestion, and a skip on one day counts against the next. His suggestion is saved when a class is marked, so Today and the attendance sheet can say whether the student followed it ("woh bunk baad ke liye bacha 💪", "must go tha ⚠"). Extra classes get suggestions like any other.

**2026-12-26 (health check, [ADR 0062](../decisions/0062-health-check-limits-headers-backup.md)):** our AI key is limited on the server as well as in the browser; "can I go home?" uses the same maths as Leave analysis; Undo reverses only its own change; typed Telegram messages count for the day they were sent.
- **2026-12-26:** in the download version all of Bunty's reminders show inside the app and stay until closed: today's plan until noon, ticket booking, and the evening mark reminder ([ADR 0064](../decisions/0064-download-version-app-lock.md)). Telegram and the extension stay in the normal version only.
- **2026-12-26:** the Telegram bot can run on Cloudflare's free plan, always on, for the normal and the download version ([ADR 0065](../decisions/0065-telegram-bot-on-cloudflare.md)). What it says and does is unchanged.

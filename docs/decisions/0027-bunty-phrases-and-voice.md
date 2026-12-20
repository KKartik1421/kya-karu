# 0027: Bunty understands set phrases in code, listens through the browser, and marks with Undo

**Status:** Accepted
**Date:** 2026-12-19

## Context

The founder wants students to mark classes and holidays by talking to Bunty, by typing or by voice, in English, Hindi or Hinglish: "aaj sir nahi aaye", "पहली दो नहीं गया, बाकी गया", "sirf third class jaunga", "25 को छुट्टी है". They asked for 50–60 common phrases, said marking should just happen, and want students told up front what Bunty understands. Students without any AI key (and the app once it's public, where the owner pays for no AI) must still get all of this.

The Phase 1 spec (§4.8) said "actions that change data are shown back to the student to confirm".

## Decision

1. **Phrase understanding is plain code in `packages/core` (`attendance/phrases.ts`), not an AI.** It normalises the sentence (Devanagari words and spoken letter names like "डीबीएमएस" become Hinglish/Roman; spelling variants like nhi/nahi become one form), then matches intents: mark (with scopes: all, a subject, 1st/2nd…, first two, last, after lunch, "baaki"), plan a day, add a holiday / local holiday / vacation / exam range, answer a question (bunks, %, go?, danger, subject, leave dates, days off), help, greeting, thanks, undo. Dates: aaj / kal (yesterday in the past tense, tomorrow otherwise) / parso / weekdays / "25th", "25 tarikh", "25 dec", "25/12", ranges "5 se 10 tak", "20 dec to 2 jan".
2. **A test list of every phrase** (`phrases.test.ts`, 85 cases: 40 marking, 7 planning, 13 calendar, 15 questions, 9 small talk, normalising) is the "training". A sentence students say that Bunty misses gets added there first.
3. **Voice uses the browser's own speech-to-text** (Web Speech API, `hi-IN` for Hindi/Hinglish, `en-IN` for English). No audio reaches our server. A one-time note tells students the browser's speech service (Google, in Chrome) turns voice into text. Where the browser can't listen (Firefox), Bunty points to the keyboard's own mic.
4. **Marking happens at once, with Undo** (this amends spec §4.8's "confirm first"). Bunty says exactly what he did ("✓ marked 4 classes as No class for kal"), lists each class, and offers Undo; "undo" / "galat hai" also works. A future day can only be marked No class; anything else there becomes a plan suggestion.
5. **Plans said to Bunty are saved per day** (`AppData.dayPlans`) and the Today day planner starts from them; tapping in the planner saves too.
6. **A local holiday said to Bunty is stored with `local: true`,** so the college-calendar step can ask about it again next year (spec §4.2).
7. **Replies come in the language the student used** (Devanagari or Hinglish words → Hinglish; English words → English; otherwise the setting), with 3–4 ways of saying each thing.
8. **A phrase guide** ("Things you can say to Bunty") shows on the first visit and stays one tap away (💡).

## Options considered

| Option | Why not (for now) |
|---|---|
| Send every message to an AI | Costs money per message, needs internet, is slower, and the owner pays for no AI once public. Kept for later only for messages the rules miss (pending founder's call). |
| Train our own language model | Needs thousands of labelled chats and GPU servers (see the "can we train Bunty" discussion in the build log). |
| Confirm before every change | Slower for the most common action. Undo gives the same safety with one tap less. |
| Record audio and transcribe on our server | Costs money, and audio is more sensitive than text. |

## Consequences

- Works offline and free, with no AI key.
- Only sentences shaped like the list are understood; everything else gets "I didn't get that" with examples. The founder wants unusual sentence types reported to them to plan a dedicated reply tool.
- Undo lasts for the current visit (the snapshot is kept in memory, not stored).
- Voice needs internet in Chrome (its speech service is online) even though Bunty himself doesn't.

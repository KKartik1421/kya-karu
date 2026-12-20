# 0028: An AI helper for what Bunty's phrases miss, 20 a day on KYA KARU's key

**Status:** Accepted
**Date:** 2026-12-19
**Builds on:** [0025](0025-photo-reader-chain-own-keys-files.md) (who pays for AI), [0027](0027-bunty-phrases-and-voice.md) (phrases in code)

## Context

Bunty's ~60 phrases (ADR 0027) cover the common ways students talk about classes, but students say many other things: "monday aur thursday dono din sir nahi aaye the", "parso pura din kharab gaya", "python ke liye best channel?", "bahut tension hai". The founder chose: **add an AI for the rest, 20 messages a day per student on KYA KARU's key**, and suggest a student's own AI key when they want to talk about something else. Cost rule (ADR 0025): the founder pays while testing; once public, students pay through their own key.

## Decision

1. **Phrases first, AI second.** Every message goes through Bunty's code first. Only an "unknown" message goes to the AI. Phrases stay free, instant, offline and unlimited.
2. **The AI translates, Bunty's code acts.** The AI never changes data. It returns JSON `{kind, phrases, reply}`:
   - `run`: it rewrites the message into Bunty's own command phrases with exact dates ("no class on 14/12/2026"), up to 7. Each phrase is run through the same phrase code, so the AI can only do what a typed phrase could, and every change comes with Undo.
   - `answer`: a short reply about attendance, using only the numbers it was given.
   - `off-topic`: on KYA KARU's key Bunty says it's not his area and suggests adding the student's own AI key ("Kuch aur baat karni hai? Apni AI key daal de…") with a 🔑 button. On the student's own key the AI's short answer is shown.
   - `wellbeing`: stress or distress. Bunty points to a real person: Tele-MANAS **14416** (1-800-891-4416, free, 24×7), and **112** when urgent. A regex check catches the obvious cases before any AI call.
3. **Daily limit:** 20 AI messages per student per day on KYA KARU's key (`CHAT_DAILY_LIMIT`), counted on the device until sign-in exists. The student's own key has no limit. Phrases never count.
4. **Which AI:** the same chain as photos. `CHAT_READERS` (defaults to `PHOTO_READERS`, so testing uses only the founder's free Gemini key). Gemini tries the light model first (`gemini-3.5-flash-lite`, then `gemini-helium`), since chat needs speed more than vision. Claude: `CHAT_CLAUDE_MODEL`, default `claude-opus-5-5`, effort low, structured output, server-side refusal fallback.
5. **Privacy:** sent are only the message, the last 6 chat lines, subject codes/names, attendance numbers and the class list for the past and next week. No name, college, phone or email. A one-time note tells the student this, and that on Google's free plan Google may use it.
6. **Safety nets in code for the AI's dates:** facts list each weekday's last and next date. If the student spoke in the past tense and the AI picked a future date, Bunty moves it back a week (or drops it). A future day can still only be marked "No class".

## Options considered

| Option | Why not |
|---|---|
| AI answers and edits data directly (tool use) | Harder to keep safe; the AI could mark things no phrase allows. Rewriting into phrases keeps one tested path for all changes. |
| AI for every message | Costs on every message, slower, needs internet. Phrases already cover the common cases for free. |
| No limit on KYA KARU's key | One student could use the whole free daily allowance. |
| Off-topic chat on KYA KARU's key | Keeps cost and scope down; Bunty is the attendance guide. The student's own key opens it up, as the founder asked. |
| Counting the limit on the server | Needs sign-in. Until then the device count is the honest option; the server also checks the count it's sent. |

## Consequences

- The founder's free Gemini key carries testing at no cost; the cap protects its daily allowance, not money.
- Testing showed the light Gemini model mixes up which Monday a student means; the past-tense safety net fixes the common case. If students report wrong dates, try `gemini-helium` first or Claude.
- The phrase list keeps growing from what the AI catches (late/proxy, "9 baje wali class" and day ranges were moved into phrases while building this).
- Once sign-in exists, move the daily count to the server.

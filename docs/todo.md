# To do (notes only)

These are targets the founder has named. **They are notes, not tasks in progress.** Nothing here is started until the founder says "do now" for it. Newest first.

## Waiting for "do now"

### 1. Merge the `phase-1` branch into `main`

- **Noted:** 2026-12-20
- **What:** all Phase 1 work (features 1–8, the website, the setup review, Dates & target / Holidays & exams, the Bunty extension, all docs) is committed on the branch `phase-1`, packed on 2026-12-20 at the founder's request. Merge it into `main` together with the login page, all at once.
- **Rule:** only when the founder says "do now". Never merge or commit on my own.
- **Note:** the repo has no remote (no GitHub yet); pushing needs one set up first.

### 2. Login page

- **Noted:** 2026-12-20
- **What:** a login page so each student keeps their own plan. Mascot character and background for it: prompt to generate in Gemini (see the mascot prompt pack in [design/02-mascot.md](design/02-mascot.md)).
- **Decisions to make then:** sign-in method (the plan in [ADR 0003](decisions/0003-initial-tech-stack.md) is Supabase Auth with Google and email OTP), what happens to data already saved on the phone (move it into the account), and an ADR for it.
- **Unlocks:** reminders from a server (Web Push, [ADR 0033](decisions/0033-reminders-without-push-server.md)), the free-photo limit per student instead of per phone, and the live calendar link ([ADR 0031](decisions/0031-calendar-file-before-live-link.md)).

## Done

- **2026-12-20:** packed all work since `3fb6c0a` into the branch `phase-1` (founder's request: keep it apart until the login page is designed, then merge everything at once).

# Decision log

Every significant decision (tech stack, architecture, data model, agent design, scope changes) is recorded here as an **Architecture Decision Record (ADR)**.

## Rules

- One decision per file: `NNNN-short-title.md` (e.g. `0002-tech-stack.md`).
- Copy [`_template.md`](_template.md) to start.
- Never delete or rewrite an accepted ADR. If a decision changes, write a new ADR and mark the old one **Superseded by NNNN**.
- Record the options that were *rejected* and why. That is the part future-you will need.

## Index

| # | Title | Status | Date |
|---|---|---|---|
| [0001](0001-record-decisions.md) | Record decisions as ADRs | Accepted | 2026-12-19 |
| [0002](0002-platform-pwa-first.md) | Platform: web app (PWA) first | Accepted | 2026-12-19 |
| [0003](0003-initial-tech-stack.md) | Initial tech stack | Accepted | 2026-12-19 |
| [0004](0004-agent-architecture.md) | AI agent architecture | Accepted | 2026-12-19 |
| [0005](0005-phase-1-scope-attendance.md) | Phase 1 scope: attendance & classes only | Accepted | 2026-12-19 |
| [0006](0006-exam-trip-predictor-in-phase-1.md) | Add exam & trip-home predictor to Phase 1 | Accepted | 2026-12-19 |
| [0007](0007-personal-first-social-in-v2.md) | Version 1 is a personal assistant; social features in Version 2 | Accepted | 2026-12-19 |
| [0008](0008-visual-direction.md) | Visual direction: Design 1 language, mobile-first, with a mascot | Accepted | 2026-12-19 |
| [0009](0009-mascot-sheru.md) | Mascot: Sheru, the Indie campus dog; brand accent electric indigo | Accepted | 2026-12-19 |
| [0010](0010-mascot-squad.md) | Mascot squad: Sheru leads, each feature has its own guide | Accepted | 2026-12-19 |
| [0011](0011-pluggable-feature-modules.md) | Features are pluggable modules, driven by one feature registry | Accepted | 2026-12-19 |
| [0012](0012-attraction-first-design.md) | Attraction first: add cool design touches freely, founder removes what they don't like | Accepted | 2026-12-19 |
| [0013](0013-monorepo-scaffold-conventions.md) | Monorepo scaffold conventions: versions, TS-source packages, TypeScript 6, Corepack | Accepted | 2026-12-19 |
| [0014](0014-india-holiday-calendar.md) | India-first academic calendar: built-in national holiday list, college calendar overrides | Accepted (data source superseded by 0016) | 2026-12-19 |
| [0015](0015-google-calendar-integration.md) | Google Calendar: private subscription link first, two-way connection later | Accepted | 2026-12-19 |
| [0016](0016-holidays-from-indian-calendar.md) | Holiday data from a popular Indian calendar, all religions | Accepted | 2026-12-19 |
| [0017](0017-local-first-storage.md) | Phase 1 data stored on the device first (localStorage), server later | Accepted | 2026-12-19 |
| [0018](0018-keep-past-semesters.md) | Keep past semesters on the device (full copy, or hand-entered numbers) | Accepted | 2026-12-19 |
| [0019](0019-build-order-features-website-mobile.md) | Build order: features first, then the full website (scroll 3D on desktop), then the mobile app | Accepted (step 4 paused by 0020) | 2026-12-19 |
| [0020](0020-web-first-mobile-app-paused.md) | Web-centric design first; mobile app paused until all web phases are done and users give good feedback | Accepted | 2026-12-19 |
| [0021](0021-own-attendance-target.md) | The student's own target beside the college minimum; rough "2nd week of July" end dates | Accepted | 2026-12-19 |
| [0022](0022-active-bunty.md) | Active Bunty: rule-based pop-ups on skips, three modes, Hinglish or English | Accepted | 2026-12-19 |
| [0023](0023-timetable-photo-claude.md) | Timetable from a photo with Claude (structured output), confirmed by the student before saving | Accepted (amended by 0025) | 2026-12-19 |
| [0024](0024-lenient-professor-exceptions.md) | Exceptions: lenient-professor subjects and per-class test/viva flags | Accepted | 2026-12-19 |
| [0025](0025-photo-reader-chain-own-keys-files.md) | Photo reader chain (KYA KARU's Claude → free Gemini → student's own key), own AI keys, Excel/Word/CSV/PDF read without AI | Accepted | 2026-12-19 |
| [0026](0026-labs-count-once.md) | A lab counts as one class by default | Accepted | 2026-12-19 |
| [0027](0027-bunty-phrases-and-voice.md) | Bunty understands set phrases in code, listens through the browser, and marks with Undo | Accepted | 2026-12-19 |
| [0028](0028-bunty-ai-helper.md) | AI helper for messages Bunty's phrases miss: rewrites them into phrases; 20 a day on KYA KARU's key, unlimited and any topic on the student's own key; wellbeing to Tele-MANAS | Accepted | 2026-12-19 |
| [0029](0029-exam-trip-predictor-design.md) | Exam & trip-home predictor: past schedules lined up against their semester, windows with confidence, official dates win, quick form / paste / files / photo, booking rules as settings | Accepted | 2026-12-19 |
| [0030](0030-college-calendar-and-local-holidays.md) | College calendar upload (photo with AI; Excel/Word/CSV/PDF/paste free on the phone) with a Check-it step; local holidays asked again each year | Accepted | 2026-12-19 |
| [0031](0031-calendar-file-before-live-link.md) | Calendar file (.ics, made on the phone) for Google / Apple / Outlook now; the live link waits for sign-in. Partly supersedes 0015 | Accepted | 2026-12-19 |
| [0032](0032-offline-and-installable.md) | Offline and installable: hand-written service worker (all screens saved, network first with 4 s timeout), manifest with registry shortcuts, install card, offline pill. Replaces Serwist from 0003 | Accepted | 2026-12-19 |
| [0033](0033-reminders-without-push-server.md) | Reminders without a push server: Bunty pop-up in the app, phone notification when allowed and the app is running, and a "mark today's classes" alarm in the calendar file for when it's closed; install option moves to the menu | Accepted | 2026-12-19 |
| [0034](0034-share-to-kya-karu.md) | "Share to KYA KARU" on Android: manifest share target, service worker keeps the file, Bunty asks if it's a timetable, exam schedule or college calendar, then the normal reader and Check-it step | Accepted | 2026-12-19 |
| [0035](0035-website-homepage.md) | Website homepage at `/` (design 1 style, left-middle menu, scroll-driven Sheru, everything from the registry); the app moves to `/home` | Accepted | 2026-12-19 |
| [0036](0036-sheru-is-a-lion.md) | Sheru is a lion (founder-made Gemini character and clips); media pipeline in `public/mascots`. Supersedes the look in 0009 | Accepted | 2026-12-19 |
| [0037](0037-help-me-study.md) | Gajju's feature becomes "Help me study": resources, planned study hours and focus mode in one guide (no new mascot); registry gets a `pitch` line per guide | Accepted | 2026-12-20 |
| [0038](0038-website-review-round-2.md) | Guide cards become an optional row with "See all" (no forced scroll), Sheru moves only with the scroll on every screen, Cheeku widened to "Future & opportunities" | Accepted | 2026-12-20 |
| [0039](0039-guide-pages.md) | A page for every guide at `/guides/<id>`: who they are, how they're built, what they do, a normal day, what they can and can't see | Accepted | 2026-12-20 |
| [0040](0040-quick-mic-and-setup-first.md) | Ask Bunty opens a quick mic over the current screen (marks live, class lights up, Undo); "present/absent" on a weekday means the last one; new students go straight to setup | Accepted | 2026-12-20 |
| [0041](0041-setup-review.md) | Setup review: degree and semester asked once, teacher and own target per subject, timetable by subject, a month/year calendar with "Your dates" first, Add date limited to my day off / local holiday / exams / semester break, one-off day changes on Today | Accepted | 2026-12-20 |
| [0042](0042-bunty-week-plan-and-attendance-sheet.md) | Bunty's 7-day plan and per-subject numbers on Today, his suggestion on every class and "followed Bunty?" after marking, one-off extra classes, rough exam/break dates, ideal-pace line, and an attendance sheet in place of the semester table | Accepted | 2026-12-20 |
| [0043](0043-bunty-workspace-semester-plan-reports.md) | Bunty's workspace (collapsed button that opens into week/month/semester plan and totals), bunks spread evenly over the semester, guide-colour card surfaces, sheet Sem view and Save, All-sems report (Year removed), extra "workshop" type, Save on custom target | Accepted | 2026-12-20 |
| [0044](0044-workspace-week-drilldown.md) | Bunty's workspace: Month lets you pick a week, Semester a month then a week, each showing Bunty's call for every day | Accepted | 2026-12-20 |
| [0045](0045-trend-chart-four-lines.md) | Attendance over time: four lines (You, Bunty's plan, At this pace, Every class), each switchable; college-minimum and separate target lines removed | Accepted | 2026-12-20 |
| [0046](0046-graphs-show-you-and-bunty.md) | Graphs lead with you and Bunty's plan: Week by week drops min/target lines, trend chart opens with two lines, one orange "Bunty" tick per subject | Accepted | 2026-12-20 |
| [0047](0047-you-vs-bunty-bars.md) | You vs Bunty: your bar beside Bunty's for each week or month (his saved calls for past classes, his plan ahead) | Accepted | 2026-12-20 |
| [0048](0048-leave-analysis-and-your-dates.md) | Leave analysis (trips added in the calendar, analysed with a "going anyway?" plan), trips in Bunty's workspace, a dated exam timeline, all your dates on Dates & target; rough exam dates become a clue, not official | Accepted | 2026-12-20 |
| [0049](0049-one-job-per-section.md) | One job per section: exam dates (rough with paper count, range or each paper) only in Dates & target, trips only in Holidays & trips, Leave analysis analyses them (better dates, tickets per trip, seniors' sheets), exam timetable in Timetable, My semesters is the archive; Exams & trip home retired | Accepted | 2026-12-20 |
| [0050](0050-dates-target-and-holidays-split.md) | Dates & target has Dates and Target buttons (per-subject targets, Save recalculates); a confirmed final end date archives and locks the semester by itself; exam types (mid-sem 1/2, end-sem, lab, other); breaks set in Dates & target; Holidays & exams gets type tabs, a home-trip planner and Bunty's risky-trip warning; graph target read-only | Accepted | 2026-12-20 |
| [0051](0051-bunty-browser-extension.md) | Bunty in the whole browser: a reminder-only MV3 extension (alarms + system notifications, no background page, site-only content script); the app builds a 7-day reminder list and hands it over; not published until the Phase 1 launch | Accepted | 2026-12-20 |
| [0052](0052-bunty-extension-three-reminders.md) | Bunty extension rings only three things: this morning's must-go classes with times (morning time picked in the extension), the evening "mark today's classes", and "book your tickets" two days before a trip; supersedes ADR 0051's reminder list | Accepted | 2026-12-20 |
| [0053](0053-login-and-device-accounts.md) | Login: Sheru's curtain animation (black → clip A pull → matched cross-fade with stage bloom into clip B loop → form → clip C lift); accounts live on the device (email, no password), each with its own plan; the first account takes over the guest plan; Supabase Auth replaces it at launch through lib/account.ts | Accepted | 2026-12-20 |
| [0054](0054-intro-questions-in-the-registry.md) | After login, /welcome asks each guide's questions, declared in the registry (Feature.intro, introHello; SHERU_INTRO): name, language, home, travel, money, gym and protein, exam prep, career goals, diet, check-ins; answers per guide in profile, language and travel keep their one home | Accepted | 2026-12-20 |
| [0055](0055-email-code-and-password.md) | Login has two checks: a 6-digit code sent to the email (signed ticket, nothing stored; Brevo or Resend; on-screen code while developing) and a password hashed on the device (PBKDF2-SHA256); new students: code then create a password; forgot password through the code | Accepted | 2026-12-20 |
| [0056](0056-bunty-on-telegram.md) | Bunty on Telegram (not WhatsApp: free, no approval): a small `apps/bot` service sends the morning plan, a trip reminder and evening tap-to-mark buttons; never chats; the app builds the 7-day feed and applies taps when opened; test mode without a token | Accepted | 2026-12-20 |
| [0057](0057-real-college-life-class-changes.md) | Real college life: "Classes over" freezes a subject's record, "Teacher on leave" drops only that teacher's classes for some days, 🔁 swaps count a slot for the subject actually taught; all applied to the class list itself so every screen, Telegram and the extension follow; lenient profs fully on their own with their own aim (supersedes ADR 0024's overall switch); homepage cards open into a full feature list | Accepted | 2026-12-21 |
| [0058](0058-squad-dock.md) | The squad dock: in the website's side menu, a stack of guide faces that fans out into a dock (live guide → its part of the app, coming guide → its about page); same faces in the phone menu and the app's side menu; one `GuideAvatar` built from the registry and face crops | Accepted | 2026-12-21 |
| [0059](0059-back-steps-up-and-home-button.md) | Back steps up a level in the app (inside a guide → its main page → home) instead of rewinding every page: three levels from the registry, deeper pages push, same-level pages replace, going up steps back; login replaces itself; a 🏠 Home pill on every app screen goes to the homepage | Accepted | 2026-12-21 |
| [0060](0060-login-email-abuse-limits.md) | Login email abuse: visitor address only from the host's own header, limits per visitor / email / day (`MAIL_DAILY_LIMIT`, default 250), counts shared through Upstash Redis, and an invisible Cloudflare Turnstile human check; both services optional and free. Replaces ADR 0055's sending limits | Accepted | 2026-12-22 |
| [0061](0061-attendance-given-chill-late-start.md) | Attendance given for any reason (seminar, workshop, cultural program, anything): marks written on each day, undone on delete; chill mode: no counting or nagging, the routine still answers; starting late: unmarked classes become bunked and a comeback plan gives the way back per subject | Accepted | 2026-12-23 |
| [0062](0062-health-check-limits-headers-backup.md) | Before launch: our AI key limited on the server (`AI_DAILY_LIMIT`), Telegram link limit, security headers, a backup file on the Me page, damaged data kept instead of overwritten, Undo reverses one change only | Accepted | 2026-12-26 |
| [0063](0063-photos-read-on-the-phone.md) | Photos are read on the phone by Tesseract (open source, free, offline, nothing uploaded) with our own table finder; unsure photos go to the student's own AI key with a step-by-step guide; the founder's AI key is removed. Changes ADR 0025's reader order | Accepted | 2026-12-26 |
| [0064](0064-download-version-app-lock.md) | A download version behind one switch, off by default: app lock (PIN or password, rescue code) instead of email login, all reminders inside the app, no Telegram or extension; the normal app is unchanged | Accepted | 2026-12-26 |
| [0065](0065-telegram-bot-on-cloudflare.md) | The Telegram bot runs on Cloudflare's free plan (webhook, a clock every minute, one Durable Object), set up with one command; downloads connect without a shared secret, each with its own token, with limits on new connections | Accepted | 2026-12-26 |
| [0066](0066-windows-version-easy-start.md) | The GitHub version is for Windows and starts with one double-click (`Start KYA KARU.bat`, needs Node.js); the website will be a separate version from the same code | Accepted | 2026-12-27 |

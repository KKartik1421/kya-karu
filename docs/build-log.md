# Build log

A dated, newest-first journal of what was built, decided and learned. Short entries; link to ADRs and agent docs for detail.

---

## 2026-12-27: Ready for GitHub

- **Why:** the founder is putting the Windows version on GitHub and wants students to understand it.
- **Built:** `Start KYA KARU.bat` with `scripts/start.mjs` ([ADR 0066](decisions/0066-windows-version-easy-start.md)); a new README with pictures, install steps, this version vs the website, the roadmap and privacy; pictures in `docs/images/`.
- **Fixed:** Bunty's chat promised "20 AI chats left" in the Windows version, where AI needs the student's own key. Bunty's timetable card now says photos are read on the device.
- **Checked:** a fresh copy in a folder with spaces installed, built and started by itself in about two minutes; all 21 app and guide screens opened with no errors; no keys or personal details in any file.
- **Public on GitHub:** the founder chose a public repository, PolyForm Strict as the licence (free to use, no changes, no re-sharing), and GitHub's no-reply address in every commit instead of a personal email. Commit ids changed because of that.
- **Not checked:** another laptop, and a laptop without Node.js.

## 2026-12-26: Bunty's Telegram bot, ready for Cloudflare's free plan

- **Why:** the founder wants students with the download to use the bot, for free.
- **Decided:** [ADR 0065](decisions/0065-telegram-bot-on-cloudflare.md).
- **Built:** the Cloudflare version around the same bot, one setup command (`online`), connections without a shared secret, and Telegram back in the download version as soon as the bot has an address.
- **Checked:** in Cloudflare's own software on the laptop: connect, a typed message, sync through the download version, the clock, strangers refused. In a normal Chrome: the Telegram card, page and homepage section.
- **Learned:** after restarting a server, the app's built-in preview pane can keep showing saved offline pages because its background worker loses the network. Normal Chrome updates correctly.
- **Online the same evening:** the founder ran the command; the bot answers at `kyakaru-bunty.kyakaru-app.workers.dev`. Checked against it from the download version: connect, sync, disconnect, strangers refused; Telegram reports no errors. A new address needs a minute or two before its certificate works.
- **Confirmed by the founder:** connected real Telegram from the download version, got Bunty's message, marked a class, and the mark reached the app.
- **Not checked:** a scheduled reminder arriving at its set time from Cloudflare, and many students at once.
- **Tests:** core 329, web 202, bot 11. Nothing is committed.

## 2026-12-26: The download version: app lock and reminders inside the app

- **Why:** KYA KARU will be a GitHub download until 4 or 5 guides are built. The founder asked for an app lock, reminders in the app only, and no change to the original app.
- **Decided:** [ADR 0064](decisions/0064-download-version-app-lock.md).
- **Built:** one switch (`apps/web/download.env`), `pnpm download`, the lock on Sheru's curtain, a lock card on Me and a lock row in the side menu, Bunty's morning plan and ticket reminders as pop-ups that stay. Email login, Telegram and the extension are left out of that version, on the website pages too.
- **Checked in the browser** (own address, port 3002, storage cleared afterwards): first opening, weak PIN refused, rescue code, lock now, wrong PINs and the 30-second wait, rescue then new PIN, 15 idle minutes, back to the same screen, no lock, removing the lock, the morning reminder with the clock set to a Monday 8 AM.
- **Not checked:** another laptop, the password choice in the browser (tests cover it), the evening reminder pop-up.
- **Tests:** core 329, web 201, bot 7. Both versions build. Nothing is committed.

## 2026-12-26: Photos read free on the phone, and the health check's recommendations

- **Why:** the founder said "do your recommended changes", asked for a ready-trained photo reader, and asked to remove their AI key.
- **Decided:** [ADR 0063](decisions/0063-photos-read-on-the-phone.md), with the results on the founder's four real photos.
- **Built:** the on-device photo reader for timetables, date sheets and college calendars; date sheets with several papers a day; a step-by-step guide for a student's own key; Bunty's own "Are you sure?" box in place of ten plain browser ones; swipe rows on the phone homepage (19,522 → 14,298 px).
- **Language rule:** screen text is in English or follows the student's Bunty language; one screen doesn't mix them. Fixed on the account card, Subjects, the extension card, the exam timeline, home and the offline page.
- **Bug found by testing:** an unreadable time crashed the "Check it" screen, for photos read by AI too.
- **Prepared, waiting for the founder's accounts:** [launch-setup.md](launch-setup.md) and `apps/bot/Dockerfile` (never built: no Docker here). Cloud sync is not written yet.
- **Learned:** the 3 MB language file reads as well as the 11 MB one.
- **Checked in the browser** (sample data in separate storage, cleared afterwards): a real timetable photo online and again with the server off (22 classes, about 3 seconds), a real date sheet (15 papers), a too-blurry photo and the key guide, the confirm box, the homepage on phone and desktop, and the welcome, share and offline screens.
- **Not checked:** a real phone (speed and memory), a real college calendar photo, a real AI key.
- **Tests:** core 329, web 193, bot 7. Nothing is committed.

## 2026-12-26: Phase 1 health check: bugs, security, smoothness

- **Why:** the founder asked for a full check before calling Phase 1 complete.
- **Decided:** [ADR 0062](decisions/0062-health-check-limits-headers-backup.md).
- **Security:** server-side limit on our AI key and on Telegram links, security headers, broken requests get a clean error, damaged data files are kept.
- **Bugs fixed:** Today crashed when a mark was removed; archiving a semester lost swaps, teacher leaves and extra classes; editing the timetable mid-semester rewrote past attendance; a finished subject stayed finished next semester; typed Telegram messages landed on the day the app was opened; chat and Leave analysis disagreed about a trip; hand-corrected classes were overwritten; Undo threw away later work; PDF timetables with days across the top went to the AI (now read on the phone, free).
- **Design:** on phones, the day's classes come right after the numbers; the "?" in KYA KARU? is no longer cut off; the Subjects title no longer touches "+ Add"; "Back then" stays on one line; the chat screen has a main landmark.
- **New:** Backup card on the Me page.
- **Speed:** Hindi fonts (~240 KB) load only where Hindi shows; website animations out of view pause (about 87 → 18 running); the grain is cheaper, and still on touch screens. Whole-homepage scroll on the founder's laptop: 7 ms a frame, worst 21 ms, none over 50 ms.
- **Checked in the browser** (sample semester, separate storage, cleared afterwards): 20 screens at phone size and five at desktop size, marking and un-marking, chat and Undo, trip and Leave analysis, timetable edit, archive, CSV and PDF import, calendar file, backup round trip. No console errors.
- **Not checked:** the setup overview, welcome questions, share and offline screens; a real low-end phone, real login emails, real Telegram, the extension inside Chrome, a live site.
- **Tests:** core 329, web 180, bot 7. Nothing is committed.

## 2026-12-23: Attendance given for any reason, chill mode, and a comeback plan

- **Why:** the founder asked for two things: days when the HOD gives attendance (seminar, workshop, cultural program, anything), and Bunty being useful to a student who doesn't attend, then starts a month late.
- **Decided:** [ADR 0061](decisions/0061-attendance-given-chill-late-start.md).
- **Built:** a 🎓 Attendance given tab in Holidays & exams and a button on Today (replaces the one-day "Workshop / duty"); chill mode on Today and in Bunty's settings; the comeback plan card on Today, with "Kuch gaya tha?" per subject; Bunty's phrases for all of it plus "aaj ka routine kya hai" and "DBMS ki class kab hai".
- **Telegram, extension, homepage:** Telegram gets `/routine` and stays silent in chill mode; both send one calm line on a day with attendance given; the homepage has a new comeback card (13 cards), two comparison rows, and Bunty's page tells the two new stories.
- **Bugs fixed along the way:** classes already inside the portal numbers were nagged as "not marked"; the extension's popup failed whenever a reminder was coming up.
- **Checked in the browser** (sample data in separate storage, cleared afterwards): 123 unmarked classes → chill → start → "max 58%" (176 of 299 classes, right); adding 5 attended moves it to 60%; 7 days of cultural program → 14 classes, only today's 3 marked now; delete puts them back; the chat phrases.
- **Not checked:** real Telegram messages and the extension inside Chrome (their code is tested, with a fake Telegram).
- **Tests:** core 329, web 171, bot 7. Nothing is committed.

## 2026-12-22: Login emails can't be abused by faking an address

- **Why:** in the pre-launch review, 40 of 40 login emails went out by faking the visitor's address, enough to use up Brevo's daily 300 and block real logins.
- **Decided:** [ADR 0060](decisions/0060-login-email-abuse-limits.md).
- **Built:** `lib/auth/limits.ts` (trusted address, limits per visitor / email / day, shared counts through Upstash when set), `lib/auth/human.ts` and `components/login/human-check.tsx` (Cloudflare Turnstile, on when both keys are set), clearer waits on the form ("12 minute") and messages for the daily cap and the human check. Code tries use the same shared counts.
- **Bug fixed along the way:** the 30 s gap applied to the whole address, so two students on one hostel Wi-Fi blocked each other. It is per email now.
- **Checked (emails faked):** 200 tries with faked addresses → 40 emails, then blocked; 20 hostel-mates at the same moment → all 20 get codes; 620 tries in all → stops at 250 for the day; with the human check on, 20 posts with no pass → 0 emails. In the browser with Cloudflare's public test keys: code, "Thoda ruk", resend and verify all work.
- **Not checked:** a real Upstash database, real Turnstile keys, or a live Vercel site.
- **Tests:** core 284, web 158, bot 6. Nothing is committed.

## 2026-12-22: One broken Telegram link no longer stops everyone's reminders

- **Why:** the pre-launch review found that a date or time zone that doesn't exist ("2026-99-99", "Foo/Bar") passed the bot's checks, then crashed its reminder round, so every student after that one got nothing, every half minute.
- **Built:** in `apps/bot/src/bot.ts`, dates must be real days and time zones must be ones the computer knows (otherwise India's is used). Each student's reminders run on their own, so an error skips only that student; it is logged once, without their token. Expired connection codes are now cleared once per round, even when nobody is connected.
- **Checked:** the script that broke it before (bad time zone, bad date, bad end date) now leaves the other student's messages intact. Run in memory, not on the real bot.
- **Tests:** two new ones, including broken data already saved in the bot's file. Core 284, web 150, bot 6. Nothing is committed.

## 2026-12-22: Switching accounts asks for the password and the code

- **Why:** the pre-launch review found that Me → "Is device pe aur accounts" opened another account in one tap, with no password or code, so a roommate on a shared laptop could open someone else's plan. That broke [ADR 0055](decisions/0055-email-code-and-password.md) (two checks for every login).
- **Built:** tapping an account now opens the login page with its email filled in, and the usual password + email code follow. The current account stays logged in until both pass; "Rehne de, … mein hi reh" goes back to Me. The email is handed over in memory only (`askSwitch` in `lib/account.ts`), never in the URL. No new decision: this makes the app do what ADR 0055 says.
- **Checked in the browser** (two sample accounts in empty storage, login emails faked, cleared afterwards): wrong password and wrong code both leave the current account open; the right ones open the other plan; cancel keeps the current account; no console errors.
- **Tests:** two new ones, including a guard that fails if anything but the login page calls `signIn`. Core 284, web 150, bot 4. Nothing is committed.
- **Still open from the review:** AI off on the live site (`PHOTO_READERS=none`, no AI keys there), plans kept only on one device, and the extension popup breaking when a reminder is coming up.

## 2026-12-21: Cleaner squad button, Ask Sheru card fix, Back that steps up, a Home button

- **Why:** founder review of the squad dock and the app: the stacked faces looked messy; the "Confused? Ask Sheru" card's text spilled out; Back rewound every page visited; no direct way back to the homepage.
- **Decided:** [ADR 0059](decisions/0059-back-steps-up-and-home-button.md) (Back steps up a level; a Home pill on every app screen).
- **Built:** the rail's squad button is now one round Sheru face with a count badge, the same size as the Login and Open-the-app circles (the dock still fans out from it). The app sidebar no longer squashes its items when it's taller than the screen (that had pressed the Ask Sheru card to 32 px). `lib/app-nav.ts` + `AppHistory` (levels, push / replace / back); login and the welcome questions replace themselves; `HomePill` in the shared page header and on Today.
- **Checked in the browser (navigation only; the founder's plan untouched):** homepage → dock → Bunty → Edit setup → Dates & target, then the browser's Back twice: Bunty's main page, then the homepage. Graph → ← Back → Bunty; Home → homepage, both stepping back rather than adding pages. The Ask Sheru card is 82 px with the text inside. The dock opens from the new button with no frames over 50 ms.
- **Tests:** core 284, web 148, bot 4; production build passes. Nothing is committed.

## 2026-12-21: The squad dock in the side menu

- **Why:** the founder asked what the side menu should hold, and suggested every mascot's picture so students pick who to jump into.
- **Decided:** [ADR 0058](decisions/0058-squad-dock.md): keep the section dots and add a compact stack of faces that fans out into a dock.
- **Built:** `GuideAvatar` (face cropped from the guide's art, or emoji on their colour), `SquadDock` in the website rail (stack → dock with lift-on-hover, green live dot, a peek card that plays the guide's clip), the same faces in the phone menu and the app's side menu, face crops for Sheru and Bunty in `lib/mascots.ts`.
- **Checked in the browser:** the dock opens on hover; Sheru → /ask, Bunty → /attendance, the other five → their about pages; Bunty's peek plays his clip; the rail fits a 768 px screen (575 px tall); the app sidebar shows Bunty's face with the live dot; no console errors.
- **Fixed along the way:** the rail first grew to 621 px (stack made smaller); on phones the full-screen menu overflowed the screen top (now scrolls, with room above the menu button).
- **Tests:** core 284, web 145, bot 4; production build passes. Nothing is committed.

## 2026-12-21: Real college life (classes over, teacher on leave, swaps), lenient profs on their own, cards that open

- **Why:** the founder: a subject's syllabus can end a month or two early; a teacher can go on leave for two weeks; two teachers can swap classes, or one take another's. Plus: a lenient-prof subject must be "a different entity altogether" with its own %, and every "what Bunty can do" card on the homepage should open smoothly and list everything that part does. Then update the homepage, Bunty's about page, the bot and extension, and check everything for bugs.
- **Decided:** [ADR 0057](decisions/0057-real-college-life-class-changes.md). Each change lives where the student already is (subject sheet, Holidays & exams, Today), and all three change the class list itself, so every screen, the plan, graphs, report, Telegram and the extension follow without extra code.
- **Built:**
  - **🏁 Classes over** in the subject sheet: last class day, a live "🔒 Final: X%" preview (red if below target), a badge everywhere, a warning from Bunty if it ended below target.
  - **👨‍🏫 Teacher on leave**, a new tab in Holidays & exams: pick the teacher (or subjects), dates or 1 week / 2 weeks / 1 month, and a live "N classes won't count". Today shows a note on those days; marking "No class" asks whether the teacher is away longer and opens the form filled in (`?teacher=&from=`).
  - **🔁 Swap** button on every class in Today: pick what was actually taught, then Bunty offers the other half of the swap the same day; "↩ timetable wala" undoes.
  - **Chat:** "OS ka syllabus khatam", "Sharma sir 2 hafte chhutti pe hain", "aaj DBMS ki jagah OS hua" (English, Hinglish, Hindi), each with Undo. Works on Telegram too.
  - **😎 Lenient profs:** always out of the overall; own aim chips (Jab mann ho / 25 / 40 / 50 / 60 / 75) in the subject sheet and a −/+ stepper in Dates & target → Target; listed apart in Today's table and the graph.
  - **Homepage:** every card in Bunty's reel opens into a panel that grows out of the card, lists the whole feature set (registry `Feature.details`), and shrinks back on close (Esc, × or tap outside). A 12th card, "Real college life", with a new visual; four new rows in "Not your average calendar app"; Bunty's about page has "Class swapped" and "Syllabus over early" in his day and the new phrases.
- **Checked in the browser** (on generated sample data in an empty browser, cleared afterwards): swap both ways and undo; "No class" → teacher question → pre-filled form → save → Maths gone from Tuesday with the note; Classes over → "🔒 final 65%" and Bunty's warning; lenient aim 40% → 45% saved; the overall dropped from 82% (97/117) to 81% (90/110) with DBMS Lab out; all three chat phrases; the card panel on desktop and phone; Bunty's about page; no console errors.
- **Bugs found and fixed:** (1) the graph and the semester report still counted lenient subjects in the overall line; now the same rule as everywhere else, with a test. (2) The card panel's grow animation was cancelled by a second, empty animation (React runs the opening twice in development); the first run's animations are now cleared, and closing mid-open shrinks from where the panel is instead of jumping. (3) A subject's own minimum and target were thrown away when it was made lenient; they're now kept, so switching lenient off brings them back.
- **Tests:** core 284, web 145, bot 4; typecheck and production build pass. Nothing is committed.

## 2026-12-20: Login / Sign up, email check, Telegram ready for a real bot

- **Pre-commit bug check:** two fixes. (1) The app leaves class-free days (weekends, holidays) out of Bunty's feed, so the "open KYA KARU" nudge would have fired early, judging the plan's end by the last class day; the feed now carries its real end date (`until`). (2) With the plan set to "the night before", a night when the bot was off meant no plan at all; it's now sent the next morning instead (once). Everything else checked: typecheck, all tests, production build, every page loads, no secrets or personal emails in the commit.
- **Final Phase 1 site update:** the homepage's "Bunty bahar bhi" section now shows both ways Bunty reaches you with the app closed: a live Telegram mock that plays the morning plan, the three-tap marking and the must-go warning on a loop, and the browser extension card (now "plan at your time"). Bunty's reel has an 11th card (Telegram), the comparison table three new rows, the privacy line mentions email sign-up, the menu says "Telegram & browser". Bunty's about page covers Telegram, the plan time, sign-in and what the bot can and can't see. Bunty also asks for the app to be opened a day before his 7-day plan runs out (the connection itself never expires). Checked on desktop and phone; core 277, bot 4, web 139 tests and the production build pass.
- **The student picks when the day's plan comes**, on Telegram and in the extension: 🌙 the night before, ☀️ a morning time, or ⏰ a set time before the first class (ADR 0056 addendum 3, ADR 0052 addendum). Bunty asks "Roz ka plan kab bheju?" right after connecting, and `/time` asks again; the extension shows a "?" badge until it's chosen. Bunty's profile picture file saved into `apps/bot/assets/` (it had only been in a temporary folder). Tests: core 276, bot 4, web 139.
- **Marking on Telegram is now three taps** (ADR 0056, addendum 2): pick the class → "Kya hua?" (attend / bunk-skip / class nahi hui / leave) → "✅ Analysis update ho gaya", all on one card. The morning plan got a "📝 Classes mark kar" button. Bunking a 🔴 must-go or ⭐ class makes Bunty send a separate "⚠️ teri routine mein problem" message a few seconds later, pointing to the website. Tests updated (core 275, bot 4, web 139 passing); the live bot reloaded with it.
- **Later the same day:** the founder pasted the Telegram token; the bot now runs as the real @KyaKaruBuntyBot (it needed one restart: it reads `.env` only at start, so the launch entry no longer pretends to watch it). Connect now jumps straight into the Telegram app (tg:// link, t.me and QR as fallbacks). Bunty's Telegram profile set (description, about, /mark and /stop menu, a new orange-glow profile picture), re-runnable with `pnpm --filter @kyakaru/bot set-profile`. Brevo key checked (accepted, nothing sent). Sender.net added for login emails (`SENDER_API_KEY`, needs an own domain); errors from the email provider now reach the server log.

- **Why:** the founder: "Telegram bot is not available", "there should be a button for login and sign up", "start the OTP service… when he enters login and password, after that OTP is sent… before send, verify that it is a valid email", "a working Telegram bot… in my Telegram app in mobile", and a step-by-step Brevo guide.
- **Why the bot showed "not available":** nothing was running. The test bot from the last session had been stopped, and a real bot needs the founder's @BotFather token.
- **Built:** Login | Sign up switch with a sliding pill (`auth-steps.tsx` rewritten); the email check before sending (MX lookup, throwaway list, "Kya ye gmail.com tha?" asked once); the bot's settings file `apps/bot/.env` and the app's `.env.local` lines, with the shared secrets already filled in, so only the Telegram token and the Brevo key are left to paste; a `bot` launch entry that restarts on `.env` changes; bot status chip, QR code and "Subah wala abhi / Mark wale abhi" on the Telegram page; /mark catches up the last 3 days; coming-day taps wait; Aaj / Kal / date in titles. New dependency: `uqr` (QR codes, MIT, no dependencies). ADR 0055 and 0056 got same-day addenda.
- **Checked in the browser:** Sign up with "riya.test@gmial.com" → "Kya ye riya.test@gmail.com tha?" → tap fix → code → password → confetti → Sheru's questions. Login with a wrong password → "Galat password"; right password → only then the code → in. Telegram in test mode on the founder's plan: Connect → QR + "Start ka wait" → pretend Start → "Connected hai"; both previews arrived ("Kal ki classes mark kar · Mon, 21 Dec"); a Monday tap stayed on the bot; /mark sent Friday's unmarked class, the "No class" tap reached the app with "Telegram se ✅ 1 class mark hui". Founder's plan backed up and restored exactly; test accounts and the bot's test data deleted.
- **Tests:** 274 core + 139 web + 4 bot; production build passes.
- **For the founder:** paste the BotFather token into `apps/bot/.env`, and the Brevo key and sender into `apps/web/.env.local` (steps in [05-workflows.md](05-workflows.md)). Nothing is committed.

## 2026-12-20: Two login checks, Bunty on Telegram, a 1-second light

- **Why:** the founder: send a code to the email "so we know it's their real email", add one more check (password or date of birth), make the bright light at the end about a second, and "a WhatsApp or Telegram bot… Bunty doesn't reply, just records your response and gives you a reminder". Make the bot and the extension easy to find in Bunty's section. Also asked: what plays for a brand-new student?
- **Decided:** [ADR 0055](decisions/0055-email-code-and-password.md) (code + password; the password over date of birth, which isn't secret), [ADR 0056](decisions/0056-bunty-on-telegram.md) (Telegram over WhatsApp: free, no business approval, editable buttons).
- **Built (login):** `/api/auth/otp` (signed tickets, 10-minute single-use codes, 5 tries, send limits), `lib/auth/email.ts` (Brevo or Resend), `lib/password.ts` (PBKDF2 on the device), `components/login/auth-steps.tsx` (email → password → code for returning students; email → code → create password for new ones; forgot password). Six code boxes that pop each digit in (paste and phone autofill work), a 30 s resend timer, a strength bar, show/hide, step dots. The new-student path ends with **confetti and "Account ban gaya! 🎉"** before the same curtain lift, then the welcome questions; returning students get "Andar aa ja!" and Home. The card shakes on a wrong answer without losing the step. The light after the curtain lift now shows for about a second.
- **Built (Telegram):** `@kyakaru/core/bot` (message text, buttons, what's due; tested), `apps/bot` (long polling, a JSON store, a small API behind a shared secret, test mode with an outbox), `/api/bot/[action]` (KYA KARU's server talks to the bot), `lib/bot-feed.ts` (7-day feed from Bunty's plan; applying taps), `TelegramSync`, the `/attendance/telegram` page (connect, times, test, disconnect), the "Bunty bahar bhi · outside the app" strip in Bunty's section (Telegram + extension cards), a Telegram card on Me and a row in Bunty's settings.
- **Checked in the browser:** new account (test email): code step with Sheru's facepalm on a wrong code → create password → paw bar → confetti → curtain → /welcome. Returning: wrong password facepalm → right password → code → "Andar aa ja!". Password stored only as a hash. Light measured at ~1.0 s. Telegram in test mode: Connect → "Start ka wait" → a pretend Start → "Connected hai · Telegram: Testu" and Bunty's pop-up; Test sent Monday's plan (🔴/🟠 calls, overall % and safe bunks); a pretend "Leave" tap on Friday's class came back as Leave in the app with "Telegram se ✅ 1 class mark hui"; Disconnect sent the goodbye and removed the link. Both cards fit at 489 px and 1280 px. The founder's own account and plan were backed up before and restored after; the test bot and its data deleted.
- **Fixed along the way:** the first send in a burst was treated as "never sent" (a 0 timestamp); a returning student's password step was labelled "Naya account".
- **Tests:** 274 core + 135 web + 4 bot pass; production build passes.
- **For the founder:** make the bot with @BotFather and an email sender (Brevo); steps in [05-workflows.md](05-workflows.md). Nothing is committed.

## 2026-12-20: Login, quicker

- **Why:** the founder found the login a bit long: "cut it by a second or two, smooth but not slow".
- **Changed:** clip A skips its near-black first half second and plays at 1.2×; clip C plays at 1.25× and hands over once the light fills the stage; the paw bar and the green tick are shorter. Timing constants sit at the top of `login-stage.tsx` ([design/05-login-page.md](design/05-login-page.md) § 5).
- **Checked:** curtain to form about 2 s quicker on laptop and phone; Login tap to the questions measured at 7.7 s (was ~10.7 s). The blend still shows one Sheru on both. The founder's plan was backed up and restored; the test account removed.

## 2026-12-20: Login page and getting to know the student

- **Why:** the founder's login design, with the Gemini clips and stills they generated; then "ask what Sheru should call you, and everything the other guides need".
- **Decided:** [ADR 0053](decisions/0053-login-and-device-accounts.md) (accounts on the device now, Supabase at launch, one seam in `lib/account.ts`), [ADR 0054](decisions/0054-intro-questions-in-the-registry.md) (intro questions declared in the registry).
- **Media:** Gemini watermarks removed (delogo), audio dropped. Clip A cut at the frame where Sheru's pose best matches clip B's first frame (SSIM on laptops; by pose on phones, where the curtain styles differ) plus 1 s of overlap; clip B made a seamless 9 s loop by fading its first second over its tail; the phone loop cropped to hide a dark notch. Reaction badges cropped from the two square stills.
- **Built:** `/login` (`components/login/login-stage.tsx`), `LoginLink` (black cover, prefetch on hover), `/welcome` (`intro-flow.tsx`), account card on Me, account row in the app menu, Login in the website rail and menu, "Hi {name} 👋" on Home. Per-account storage for the plan, AI key and Bunty chat.
- **Checked in the browser (1242 wide and 375 phone):** the A→B blend first showed Sheru twice (ghosting); fixed with the matched cut, a 1 s blend and the bloom, then re-checked frame by frame. Wrong email → shake + facepalm; valid → paw bar + watch badge → green tick → clip C with the form fading out → /welcome. Every guide step, the protein question appearing only after gym: yes, the finish confetti, Home's hello, Me's account card, the already-logged-in card, a second account starting empty, reduced motion (still, no video). Fixed along the way: the form vanishing abruptly during the lift, "IN" shown for the 🇮🇳 flag on Windows, "bol raha hoon" for Mausi (now gender-neutral), the logo wrapping on phones, a big gap on the phone welcome, the app side menu cut off on short laptops (now scrolls). The founder's own plan was backed up before testing and restored after.
- **Tests:** 267 core + 127 web pass; production build passes.
- **Next:** the founder's "one more thing", then the final homepage update. Merge `phase-1` into `main` and commit only on "do now".

## 2026-12-20: Dates & target vs Holidays & exams

- **Why:** the founder's morning review: the end date is a guess at setup and should be confirmed later, then archived for good; targets were also changeable on the graph; exams needed types; breaks and home trips needed a clear home.
- **Decided ([ADR 0050](decisions/0050-dates-target-and-holidays-split.md)):** Dates & target has two buttons. **📅 Dates**: semester dates with a "This is the final date" switch, every exam, semester breaks (up to 2). **🎯 Target**: college minimum, overall target, per-subject target and minimum, emergency bunks; **Save** makes Bunty recalculate and say so. Holidays & trips is renamed **Holidays & exams**. The graph only shows the target.
- **Built:** exam list with types (Mid-sem 1, Mid-sem 2, End-sem, Lab exams, Other; rough, start–end or each paper); breaks card; per-subject target picker; final-date confirm and **auto-archive** (`SemesterLock`, `semesterOverDay`; archived semesters show 🔒 Final and can't be edited); Holidays & exams **type tabs** (All, Exams, Breaks, Home trips, Days off, Local holidays) with a line saying what each does; **home-trip planner** (after each mid-sem, after end-sems, any dates: leave on…, back by… is fine, till… carefully, after that hard); Bunty's **"I don't think you should do that"** pop-up when a risky trip is saved, with "Know more →" to Leave analysis. Trip maths shared in `lib/trip-impact.ts`. Timetable → Exams lists every exam.
- **Checked (375 and 900 wide):** per-subject 80% for DBMS saved, Bunty said "52 safe bunks left"; Mid-sem 1, Mid-sem 2 and Lab exams added and named; a 2-week break added; the planner offered after Mid-sem 1 / Mid-sem 2 / end-sems; a 29 Dec – 15 Jan trip got the warning (49 classes, 4 subjects below the line); a confirmed past end date archived Sem 4 as 🔒 Final and opened setup for the next one. No sideways scroll on 9 screens. 379 tests and the build pass. Fixed along the way: "Mid-sem 0" labels, "~1 papers", a squashed Save button, the Target tab title overflowing on phones, a second mid-sem saying "no schedules".
- **Bunty in the whole browser ([ADR 0051](decisions/0051-bunty-browser-extension.md)):** a reminder-only extension in `extensions/bunty/` (not published). The app builds a 7-day list (morning line, must-go classes 15 minutes before, evening "mark today", exams, trips, booking) and hands it over only when the extension says hello; the extension sets one alarm per reminder and shows a system notification with "More details →". No background page, runs only on the KYA KARU site, no network. Checked: the app sent 7 reminders on hello (e.g. "DBMS 09:00 baje: jaana padega ⏰" at 08:45 on Monday, "Mid-sem 1 kal se 📝" the evening before). Loading it in a real Chrome is for the founder to try (developer mode).
- **Bunty extension trimmed ([ADR 0052](decisions/0052-bunty-extension-three-reminders.md)):** after the founder's review it rings three things only: the morning's must-go classes with times (morning time picked in the extension popup), the evening "mark today's classes", and "book your tickets" two days before a trip. No per-class, exam or booking-day alarms in the extension.
- **Homepage brought up to date, extension made visible:** Bunty's card reel now describes today's app (own targets, Bunty's week/semester plan, Holidays & exams, leave analysis warnings, the 🎤, locked semester reports) and has a 10th card for the browser extension with its own visual. New "Bunty in your browser" card (`components/bunty-extension-card.tsx`: three mock notifications slide in) as a homepage section (`#extension`, in the side menu as "In your browser") and on the Me page. Bunty's live section text, the "Not your average calendar app" table (own target, semester plan, risky-trip warning, browser reminders) and his about page (workspace, 🎤, planning a trip, semester over, what the extension can and can't see) updated. Checked in the browser at phone width; 384 tests and the build pass.
- **Packed into a branch:** at the founder's request, everything since the first commit went into the branch `phase-1`, to be merged into `main` with the login page, all at once ([todo.md](todo.md)).
- **Next:** see [todo.md](todo.md): the login page, then the merge, each when the founder says "do now".

## 2026-12-20: One job per section

- **Why:** the founder found duplicates: trips could be added in two places, exam dates in three, tickets lived apart from the trip, "all semesters" was in two places. Rule: every section does one job, named for it, with a line saying what it does.
- **Decided ([ADR 0049](decisions/0049-one-job-per-section.md)):** Dates & target is the only place for semester dates, targets and **exam dates** (rough: month + week + length + **how many papers**; start–end; or each paper, checked against Bunty's guess). Holidays & trips is the only place for holidays, breaks and trips; exams show there as "no classes" days. Leave analysis only analyses trips. Exams & trip home is retired; its date-sheet upload stays as **Seniors' date sheets**, reached from Leave analysis.
- **Built:** exam card in Dates & target (also in setup); **📝 Exams tab in Timetable**; Holidays & trips lists exams and "Going home after mid-sems / end-sems?" (from your own exam dates first, Bunty's guess otherwise), and a trip added there is tied to its exams and moves with them. Leave analysis: trips from the calendar only, **better dates** (same trip moved up to 2 weeks, then the smallest cut that helps, with "Move my trip"), ticket plan per trip, "When can I leave after exams?", link to seniors' sheets. Booking (Today card, reminders, chat, calendar file) now follows saved trips (`lib/trips.ts`). Today's tiles renamed with a "what it does" line and a live status. My semesters holds the report and every-semester graphs; the graph keeps 30 days / Semester.
- **Checked (760 and 375 wide):** rough end-sem "2nd week of March, 2 weeks, 5 papers" saved as 8–21 Mar and showed in Timetable → Exams and in Holidays; "Going home after end-sems" suggested 22 Mar and saved tied to the exam; changing the last paper to 25 Mar moved the trip to 26 Mar – 2 Apr (same length) and Bunty said "Yours is 7 days later. Your dates win." A 12-day January trip got "9 din baad · 24 classes" instead of 36, and Move worked. `/attendance/graph?range=all` opens My semesters. No sideways scroll on 9 screens. Test data restored afterwards.
- **Fixed while checking:** the go-home day came from Bunty's guess even when the student's own exam dates said later; Better dates offered only drastic cuts ("11 din chhota"); a trip added from the go-home row had no name or exam link.
- **Tests:** 262 core + 114 web pass; production build passes. Four tests rewritten for trip-based booking, one added for paper counts and date sheets.

## 2026-12-20: Leave analysis and all your dates

- **Checked first:** the exam predictor already used seniors', own past and official schedules plus calendar exam ranges. Fixed: a **rough** exam range from setup counted as official and hid the rest; it's now one more clue (test added).
- **Built (ADR 0048):** calendar "My day off" → **Trip / day off** with quick picks (Going home, Trip, Hiking, Wedding, Fest, Sick). Leave planner → **Leave analysis**: your trips, Bunty's verdict, every subject before/after, and a new **"Tickets booked? Going anyway?"** plan (exam clash, smallest fix, no bunks before leaving, what each subject needs after, approved leave). Bunty's workspace lists trips coming up with **Learn more →**. The exam bar became a dated step timeline with a Today marker. **Dates & target** opens with **Your dates**: semester, exams (yours or Bunty's guess), predicted go-home day, trips, breaks, local holidays, each opening the calendar editor by deep link.
- **Checked (half-screen 760 and phone 375):** + Trip / day off opened the form, saved "🏠 Going home" 21–24 Dec and came back to Dates & target; Analyse showed "Ja sakta hai, par sambhal ke", 13 classes, 83%→74%, plus the warning that Bunty's mid-sem guess (22–29 Dec) falls in the trip, "3 din pehle wapas aa" and "OS ki 40 mein se 30 jaana"; workspace said "Is hafte: tu bahar hai · 🏠 1 din". No sideways scroll. Test trip removed afterwards.
- **Fixed while checking:** the trip emoji showed twice; on phones the analysis sat below the what-if form; the workspace said "koi class nahi, aaram kar" during a trip; "in 1 days".

## 2026-12-20: You vs Bunty bars

- **Built (ADR 0047):** the bar chart is now **You vs Bunty** with a Week / Month switch: your bar beside Bunty's for each period. Past: his call saved when you marked; ahead: his semester plan (dashed). Bunty's plan is shared between Today and the graph (`lib/bunty-plan.ts`).
- **Checked:** week view (past weeks yours, coming weeks Bunty's plan), month view (Nov you, Dec both, Jan–Feb plan).
- **Note:** the sample data has almost no saved Bunty calls, so past weeks show only your bar until classes are marked in the app.

## 2026-12-20: Graphs show you and Bunty's plan

- **Built (ADR 0046):** Week by week lost its 75% and target lines; Bunty's plan bars are orange. Attendance over time opens with You + Bunty's plan (the other two are extras). Every subject shows your bar and one orange "Bunty" tick.
- **Checked:** fresh load shows two lines on; Week by week has only bars; Every subject ticks are orange.

## 2026-12-20: Four switchable lines on the attendance graph

- **Built (ADR 0045):** Attendance over time now has four lines, each with an on/off chip: You, Bunty's plan (to the target, in his orange), At this pace, Every class. The college-minimum and flat target lines are gone. The choice is remembered; at least one line stays on. End labels never overlap.
- **Checked:** all four on (93% / 83% / 69% ends); hiding At this pace and Every class leaves only You + Bunty's plan, and the choice is saved.

## 2026-12-20: Pick a week in Bunty's workspace

- **Built (ADR 0044):** Month shows Week 1, 2… chips; Semester shows month chips, then week chips; the picked week lists Bunty's call for every class, day by day.
- **Checked (phone size):** Semester → Feb '27 → Week 3 (15–20 Feb) listed six days; Month → Week 2 (28–31 Dec) listed four. No page overflow.

## 2026-12-20: Bunty's workspace, semester plan, reports

- **Built (ADR 0043):** Bunty's plan on Today is now a button that opens into **Bunty's workspace**: overall %, went/held, bunked, bunks left, and **Week / Month / Semester** plans (weeks shown as go/bunk bars), per-subject numbers, links to the graph and leave planner. Bunty's cards blend ink into his orange (`guideSurface`, from each guide's colour). Attendance sheet: **Sem** view (a column per week), **Save** as a spreadsheet (CSV), sideways scrolling with scrollbar and drag. Graph: **Year removed**; **All sems** has a report: pick any semester for its numbers, subjects and sheet. Extra form: optional type (Workshop, Seminar…), buttons fit on phones. Custom target has a **Save** button.
- **Core:** `recommendDays` spreads bunks evenly over the classes ahead (`spread`, default on) and plans to the last class day; new test.
- **Learned:** planning a whole semester greedily used every bunk in the first week ("21 Dec: bunk 11"). Spreading fixes it.
- **Checked in the browser** (760px half-screen and 375px phone): workspace closed and open, sheet Sem view scrolls (881px inside 408px) with no page overflow, report for Semester 4 and 3, custom target stays 69 until Save then 80, a Workshop for CN saved with its badge. Data restored afterwards.
- **Fixed:** a date header peeking out behind the sticky subject column; report stats too narrow for "75%"; "Optional" sitting over the required subject chips.

## 2026-12-20: Bunty's week plan, attendance sheet

- **Built (ADR 0042):** "Bunty ka plan · is hafte" on Today: the next 7 days with 🟢/🟡/🔴 on every class, a skip on one day counting against the next, plus every subject's %, bunks left and classes to attend till semester end. Each unmarked class shows Bunty's suggestion; once marked it shows what he said and what you did. One-off **extra classes** (subject, time, 1–3 hours). **Rough** exam and break dates (month + week + length). On the graph: an **ideal pace** line, dashed "Bunty's plan" bars for weeks to come, and a fuller Bunty note. The semester table is replaced by an **attendance sheet** (subjects × days, week or month, day and week totals, % till now).
- **Core:** `recommendDays` with tests.
- **Checked in the browser:** the plan card and subject numbers; an extra DBMS class on a Sunday got "can skip", and marking it Went showed "woh bunk baad ke liye bacha"; the sheet in week and month views (month: Week 1 78% 11/14 …); rough exams saved as 15–28 Feb with "~ 3rd week of Feb · about 2 weeks". Sample data restored afterwards.
- **Fixed:** the ideal-pace end label sat on top of the target label.
- **Also:** login-page prompts (Sheru at the hostel gate) added to the character prompts doc.

---

## 2026-12-20: Setup review

- **Checked against the founder's list:** already there were the first/last day (exact or rough), college minimum, own target, Saturdays, emergency bunks, calendar upload, exams, local holidays, Indian holiday switches and per-class Went / Bunked / No class / Leave.
- **Built (ADR 0041):** degree, branch, semester number and total semesters (asked once, kept across semesters); a teacher and an own target per subject (Bunty understands teacher names); a **By subject** timetable where you tick the days each subject runs and tap its time; a calendar with **Your dates** on top (Upload / Do it myself), a **Month or Year** view and the month's (or this week's) holidays underneath; Add date limited to **My day off, Local holiday, Exams, Semester break** (with 1–8 week chips); and Today buttons for **"Aaj class hui thi?"**, **Holiday** and **Workshop / duty**, each with **Wapas badlo**.
- **Checked in the browser:** ticking Friday for DBMS dropped it into the first free period and unticking removed it; a 2-week break and a day off saved to the right places; on a Sunday, Monday's timetable put 4 classes on the day and Change back removed them; on a Friday, Workshop marked 3 classes excused and Holiday cleared the day. The sample data was restored afterwards.
- **Fixed:** the timetable's "Photo or file" button covered the title on mid-size screens; the holiday list's heading was cut off.

---

## 2026-12-20: Quick mic, setup first

- **Built:** tapping Ask Bunty no longer opens the chat page. A small panel pops up and Bunty listens straight away (ADR 0040). Say "mark my operating systems class present" and the class is marked on the spot: Today jumps to that day, scrolls to the class, outlines it in indigo with a "🐓 Bunty marked" badge, and the reply shows Undo. A type box covers browsers that can't listen, and "Full chat" is one tap away.
- **Built:** a brand-new student who opens Bunty lands on setup (semester, subjects, timetable, holidays). Setup's Back goes Home until something is set up.
- **Fixed:** "mark OS present on Friday", said on a Sunday, was read as next Friday (Christmas). "Present", "absent" and "bunked" now mean the day just gone; plans ("Friday ko sirf OS jaunga") still mean the coming one. New tests cover both, plus "mark my operating systems class present" by full name and in Devanagari.
- **Fixed:** on phones the panel covered the class it had just marked; the page now gets room at the bottom while the panel is open, so the class scrolls clear.
- **Changed:** the speech and AI-helper code moved to `lib/bunty-voice.ts`, shared by the chat and the quick mic. The chat also lights up the classes it marks now.
- **Data:** cleared the sample data in the founder's browser (sample semester, chat history, AI counters and an old backup), as asked. The app now opens on setup.
- **Not tested:** real speaking; the Browser pane blocks microphones. Checked by typing in the panel on desktop and phone: marked, lit up, undid.

## 2026-12-20: Hover flicker fix, guide name as a key

- **Fixed:** cards that lift on hover flickered when the cursor sat near their bottom edge (from the founder's screen recording): the card lifted out from under the cursor, lost the hover, dropped back and lifted again. The idle float made it worse. Now every lifting card reads the hover on a still outer frame and only the card inside moves (whole package, "Just a helper", "Everything … does", and the guide pages' cards and previous / next links); the float pauses while hovered. Checked: cursor 8 px above a card's bottom edge holds a steady 12 px lift for 2 s.
- **Changed:** the guide name in "Everything … does" is now a tilted key in the guide's colour with an ink shadow that presses down, a shine that sweeps across, and a bobbing "tap · switch guide ↓" tag (calmer once opened), so it reads as clickable even when scrolling fast. On phones the name gets its own line with room for the tag.
- **Rule for later:** never put a hover that moves an element on that same element; read the hover on a parent that stays still (`group` on the frame, `group-hover:` on the card).

## 2026-12-20: Guide pages

- **Decided:** ADR 0039.
- **Built:** every card in "Meet the squad" opens that guide's own page at `/guides/<id>`. Bunty's page covers who he is (an agent that reads your real attendance and acts), how he's built (our tested code, ~60 everyday phrases, a ready-made AI for the rest), what he can do (with the card pictures), a normal day with him, what he can and can't see, and things to say to him. Sheru, Gilli, Gajju, Cheeku, Mausi and Kachhu have pages that describe the plan. Previous / next links walk the squad.
- **Also:** the footer is shared by the homepage and the guide pages; Space-to-jump is off on pages without homepage sections; guide pages are saved for offline use (the offline test now expands `/guides/[guide]`).
- **Checked:** desktop and phone (Bunty and Cheeku), all seven pages built ahead of time, no sideways scroll; tests pass.

## 2026-12-20: Website review, round 2

- **Decided:** ADR 0038.
- **Fixed / changed:**
  - "Everything … does" no longer holds the page for 3 screens: it's one screen with a row you swipe, drag or flip with ← → arrows, a running counter, and "See all N" to open every card as a grid ("Show as row" brings you back to the heading).
  - "The whole package" cards: the scroll-in effect and the hover were fighting over the same movement, which made hover lag. Now three layers: scroll-in, a slow idle float (staggered per card), and a smooth hover lift with a soft shadow.
  - Cheeku is now "Future & opportunities": internships, jobs, hackathons, competitions, scholarships, competitive exams, skills and higher studies (registry, hero line, comparison table, docs).
  - Hero on half-width laptop screens: Sheru stands just right of the text (measured, not guessed), his bubble stays on screen, and the bottom bar no longer wraps. Checked at 760, 900, 1100 and 1440 px.
  - Phones: the first card kept its margin after snapping.
- **Checked:** desktop and phone; 357 tests and the build pass.
- **Next:** a page per guide from "Meet the squad", starting with Bunty (what he is, how he's built, what he does, what he can and can't access).

## 2026-12-20: Guide picker on the "Everything … does" cards

- **Built:** the guide's name in "Everything Bunty does for you" is now an underlined dropdown in that guide's own colour. Pick Gilli, Gajju, Cheeku, Mausi or Kachhu and their cards slide in; guides not live yet show a "Coming in Phase N" tag and a placeholder picture on each card, so their real card pictures drop in later (`REEL_VISUALS` / `GUIDE_ICONS` in `components/site/reel-visuals.tsx`). One reel for the whole squad, built from the registry.
- **Added:** each guide's own colour (`GUIDE_COLORS` in `lib/mascots.ts`), kept clear of indigo and the attendance red/amber/green.
- **Also in:** Sheru now moves only with the scroll on every screen (phones get a lighter 2.1 MB clip, `sheru-orbit-sm.mp4`) instead of looping on phones; Sheru keeps clear of the hero text on half-width laptop screens (not yet checked in the browser).
- **Checked:** desktop and phone (picker opens, Cheeku's cards swap in, no sideways scroll); 357 tests and the build pass.

## 2026-12-20: Website fixes from the founder's review

- **Decided:** ADR 0037: Gajju's feature becomes "Help me study" (resources, planned study hours, focus mode); no new guide. The registry gets a `pitch` line per guide.
- **Built:**
  - hero: "Not just an attendance app →" with every guide in five lines on desktop, and a chip row of the squad on phones, both from the registry;
  - a new "Not just attendance. The whole package." section: one card per guide (live or phase, what they do, their highlights);
  - "Not your average calendar app.": a new title, three reasons to use it (it answers instead of reminding, made for Indian colleges, one squad for everything) and two more comparison rows;
  - every card in "Everything Bunty does" now has a small illustration (subject bars, Go/Skip chips, photo scan, holiday calendar, day plan, leave verdict, train ticket, chat, graph) from `components/site/reel-visuals.tsx`; future guides plug into the same file.
- **Fixed:**
  - squad cards: the clip now replaces the picture on hover instead of playing behind a zoomed picture;
  - magnetic buttons: only the nearest one moves, by at most 9 px, so two buttons never collide;
  - the cursor is now an arrow pointer that turns indigo over anything clickable and trails a label pill (the round cursor is saved for a future About page);
  - smoother effects: the effects loop measures buttons only when the mouse or page moves, and the reel counter no longer re-renders every frame;
  - Windows drew 🇮🇳 as "IN" (now 🛺); Sheru's speech bubble covered the phone chips.

## 2026-12-19: Website polish pass, the real Sheru orbit and Bunty

- **New media from the founder (Gemini):** Sheru's 360° orbit clip (front, side, back, and round again), Bunty's idle loop with the alarm clock, and a Bunty still. Cleaned with the media pipeline in `docs/design/02-mascot.md`: corner sparkle blended out, audio dropped, the orbit re-encoded all-keyframe for scroll scrubbing, phone and Bunty loops made "boomerang" (forward then backward) so they loop without a jump.
- **Built:**
  - an intro curtain: an ink screen with a 00→100 counter that follows the page and Sheru's video loading (1.1 s to 2.6 s), funny status lines and an indigo wipe; once per browser tab, skipped with reduced motion. A tiny script in the root layout decides before paint, so nothing flashes.
  - a custom cursor (dot plus a trailing indigo ring that grows over links and shows labels like "Drag" on the squad and "Bunty" on his cards), magnetic buttons, 3D tilt on the phone mock-up, count-up numbers, and an indigo scroll-progress line. Mouse only; touch is unchanged.
  - a question strip that speeds up, tilts and reverses with your scrolling.
  - Bunty's section rebuilt around the real Bunty: his clip blended into the page, the app floating in front, notification chips bobbing, a giant outlined "BUNTY" behind, count-up stats.
  - a pinned sideways reel of everything Bunty does (desktop: vertical scroll slides the cards across with a big running counter; phones: a swipe row).
  - word-by-word heading reveals, a squad-faces row in "Meet the squad", and squad cards with real pictures that play their clip on hover. Each guide's media lives in one map, `apps/web/lib/mascots.ts`.
- **Learned:** Gemini's studio backdrop is warmer and darker than our bone. A light `brightness` lift plus `mix-blend-mode: multiply` makes the backdrop vanish into the page without any cut-out.
- **Fixed while checking:** reel cards sliding under the menu rail (faded edge); the phone mock-up hid Bunty on phones (scaled down there); the inline intro script triggered a React warning (moved to Next's `beforeInteractive` script).
- **Next:** generate the other five squad members from `docs/design/04-character-prompts.md`; then sign-in and sync.

## 2026-12-19: The website homepage, and Sheru becomes a lion

- **Decided:** ADR 0035 (website at `/` in its own `(site)` route group, app moved to `/home`; menu at the middle of the left edge; everything built from the registry) and ADR 0036 (Sheru is a lion: the founder generated the character and two clips in Gemini).
- **Built:** the homepage in the design 1 style. Hero with the fitted wordmark and Sheru; pinned story ("Not an AI lab. Just a senior." / "Meet the squad."); question marquee; Bunty's live section with every highlight and a phone mock-up; "Not just a calendar app" table; "Just a helper. Seriously."; squad cards you can drag (Sheru's real picture, emoji for the rest); roadmap by phase; indigo "Ask Sheru." with Sheru waving; footer with an outlined wordmark. Left-middle menu rail with section dots and a full-screen overlay. Lenis smooth scrolling, reveal on scroll, Space to jump. Features gained a `highlights` list in the registry.
- **Sheru on scroll:** the portrait clip (walk up, wink and wave, turn and walk) is scrubbed by the scroll on desktop, re-encoded with every frame a keyframe so it plays backwards just as smoothly; he slides left for panel 01 and right for panel 02. Phones get a 0.7 MB loop; reduced motion gets the still. Gemini's corner sparkle was blended out; audio dropped.
- **Fixed while checking:** the pinned Sheru scene showed through the sections below (they now have a solid background); the squad ring caused a hydration mismatch (rounded positions); a menu click could leave the page stuck mid-scroll (forced scroll); on phones the speech bubble ran off the screen and the menu button covered the question chip.
- **Checks:** core 250 / web 107 tests, typecheck and production build OK (`/` and `/home` static). Checked at 1440×900 and 375×812.
- **Next:** the founder generates the 360° Sheru clip and the six squad characters from [design/04-character-prompts.md](design/04-character-prompts.md); then the rest of the website pages and testing on the web (ADR 0019).

---

## 2026-12-19: Share to KYA KARU on Android (feature 8 of 8, Phase 1 features done)

- **Decided:** ADR 0034. Web Share Target in the manifest; the service worker keeps the shared file and opens a "Ye kya hai?" screen, because the same share menu brings timetables, date sheets and college calendars.
- **Built:** `share_target` (photos, PDF, Excel, Word, CSV, text); `POST /share-target` caught by the worker (route-handler fallback if the worker isn't running); `/share` with preview, Bunty's guess first, and semester / file checks; `lib/shared-file.ts` hands the file to the timetable, exams or calendar reader (`?shared=1`), which reads it exactly like a picked file. Android tip on the upload screen. The share screen highlights no bottom tab.
- **Fixed while building:** the worker's share code first used the address before reading it, and a `'\n'` inside the worker template would have become a real line break; a new test now checks the served worker script is valid JavaScript.
- **Checked on a production build:** a CSV shared the way Android does it reached `/share` ("CSE 3rd sem time table.csv · CSV · 1 KB", Bunty's guess: Class timetable); tapping it opened Check it with 20 classes and 4 subjects, read on the phone with no AI, and the shared copy was deleted. A text share showed exam and calendar waiting for a semester. Not tried: a real Android phone's share menu (needs the app online and installed).
- **Phase 1:** all 8 remaining features are built. **Next:** the full website homepage in the design 1 style (ADR 0019 build order).

---

## 2026-12-19: Evening reminders, install moved to the menu, text overflow fixes (feature 7 of 8)

- **Decided:** ADR 0033. No push server yet (needs sign-in), so reminders come three ways: a Bunty pop-up in the app, a phone notification when allowed and KYA KARU is running, and a daily "📝 Mark today's classes" alarm in the calendar file for when the app is closed.
- **Built:** `lib/reminders.ts` (pure, tested) decides what's due: the evening reminder from the student's time (7/8/9/10 PM or any time) if today's classes aren't marked, skipping trip days; ticket booking the evening before it opens and that morning; Tatkal morning. Each shows once. `ReminderHost` checks every minute and when the app comes back to the front; tapping a notification opens the right screen. Settings in Bunty settings → 🔔 Reminders.
- **Founder feedback, install:** offline is a plus point, not the main thing. The big install card is gone from Home; install now lives in the desktop side menu and on the Me tab, with a small pinging dot on Me in the bottom bar until installed.
- **Founder feedback, overflowing text:** scanned all 19 screens at 320, 375, 768, 1024 and 1280 px. Fixed: tool tiles on laptop screens (3 squeezed columns, cut subtitles) now 2 columns with wrapping text; long subject and holiday names wrap to two lines instead of being cut (subjects, graph, leave planner, exams, calendar, side menu).
- **Also fixed:** marking several days at once listed the same subject twice under Bunty's reply (and caused a React warning); now "MATHS · No class ×2".
- **Checks:** core 250 / web 103 tests, production build OK. Reminders section checked on a phone; side-menu install item checked on desktop.
- **Not tested:** a real phone notification (the browser pane blocks notification permission) and the evening pop-up firing live (today, a Saturday, has no sample classes; the tests cover it).
- **Next:** feature 8, "Share to KYA KARU" on Android.

---

## 2026-12-19: Works offline and installs like an app (Phase 1 remaining feature 6 of 8)

- **Decided:** ADR 0032. A hand-written service worker instead of Serwist (planned in ADR 0003): ~120 lines of our own code, no build plugin or dependency, and full control of the offline screen list.
- **Built:** `/sw.js` (route handler, new version every build) saves all 19 screens and their files on first open; pages are network first with a 4 s timeout, then the saved copy, then a new `/offline` page; static files are kept and old ones cleaned up after updates; `/api` untouched. `lib/offline-pages.ts` lists the screens, with a test that compares it to every `page.tsx`. Manifest with PNG icons (new indigo "?" icon, maskable and Apple versions), `en-IN`, and long-press shortcuts from the feature registry. Install card on Home and Me (one tap on Android/desktop Chrome, steps on iPhone, "Not now" for 14 days). Offline / back-online pill. Photo reading says "No internet" up front on all three upload screens.
- **Checked on a production build with the server switched off:** Today opened with all numbers and styling; tapping "Semester graph" fell back to a full page load from the saved copy; "aaj sab classes gaya" in chat marked 2 classes; an unsaved address showed the offline page; the pill showed when the browser went offline. The install card shows the steps in the preview browser (it doesn't offer Chrome's one-tap prompt). Test copy's worker, caches and data were cleared afterwards.
- **Tests:** 250 core, 96 web (offline screen list).
- **Next:** evening reminders (feature 7 of 8).

## 2026-12-19: Calendar file for Google / Apple / Outlook (Phase 1 remaining feature 5 of 8)

- **Decided:** ADR 0031. The private calendar link from ADR 0015 needs the student's data on our server, which waits for sign-in (ADR 0017), so Phase 1 ships a `.ics` file made on the phone instead.
- **Built:** `toIcs` in `packages/core/src/calendar/ics.ts` (no dependency: line folding at 75 bytes that never splits Hindi letters, escaping, IST → UTC, all-day events, reminders). `lib/calendar-export.ts` turns the model into events: classes from today (room, ⭐ test days, labs, lenient prof; classes inside saved trips left out), holidays and breaks, extra working days, exam periods, Bunty's likely end-sem dates, leave trips, booking-open and Tatkal reminders. The `/attendance/calendar` screen has a live event count, switches for each part, a reminder before each class (off/5/10/15 min), Download and Share buttons, and steps for Google, iPhone and Outlook. A 📆 "Google Calendar" tile on Today shows "✓ Added" or "⚠️ Changed: add again".
- **Checked in the browser:** the sample semester made 181 events; the file had CRLF lines, 9:00 AM IST written as 03:30 UTC and the booking reminder. After adding a test holiday the tile and the screen both said to add it again. Fixed: the "changed" check would have fired every day as classes passed, so it now rebuilds events as of the day the file was added; "1 exam weeks" wording. Test data removed afterwards.
- **Tests:** 250 core (4 .ics), 95 web (5 calendar export, including "not stale just because days passed").
- **Next:** works offline and installs like an app (feature 6 of 8), done the same day.

## 2026-12-19: College calendar upload and local holidays (Phase 1 remaining feature 4 of 8)

- **Built:** `/attendance/setup/calendar/import` (ADR 0030), from a new "Upload college calendar" card on the calendar screen. Photo (AI, the same reader with `doc: "calendar"`), or Excel/Word/CSV/PDF/pasted text read on the phone for free. A Check-it list shows every date with a switch and a ✎ editor before anything is saved; events like fee payment, dates already saved and dates outside the semester start switched off; the calendar's semester dates can replace the saved ones. "Try a sample" fills a made-up calendar inside the student's semester.
- **Local holidays:** any holiday can be marked 📌 local; `localHolidayAsks` (core) finds last year's local holidays coming round within a week on a class day, and Today asks "is it a holiday again?" with Yes / No. Yes adds the day (asked again next year), No changes nothing.
- **Checked in the browser (phone + desktop):** the sample's 5 lines → 4 dates on and the fee line off; the working Saturday saved with Monday's timetable; the local-holiday card showed for a test entry from last year, Yes added the day and the card went away. Fixed: the 🇮🇳 flag shows as "IN" on Windows (now 🏛️), the sample used dates outside the semester, "Annual fest to no classes" kept a stray word, long names were cut off, and the No button didn't fit on a phone. Test data removed afterwards.
- **Tests:** 246 core (6 local-holiday), 90 web (12 calendar reading + local asks with sample data).
- **Next:** calendar link for Google / Apple / Outlook (.ics), feature 5 of 8, done the same day as a file (ADR 0031).

## 2026-12-19: Exam & trip-home predictor (Phase 1 remaining feature 3 of 8)

- **Built:** `/attendance/exams` (ADR 0029). Add seniors' or your own past mid-sem/end-sem schedules by a quick form (first/last paper, papers, days off between), pasting a WhatsApp message, an Excel/Word/CSV/PDF file (all free, on the phone) or a photo (AI, same reader as timetables). Bunty predicts first and last paper as windows with a confidence chip, prep leave, gaps, the likely order, the travel day, and when train or bus booking opens (60 days ahead for trains, Tatkal the day before; settings with a checked date). Official dates replace the guess and show how far off it was.
- **Also:** Today gets an "Exams & trip home" tile and a booking countdown card; Bunty answers exam and ticket questions in chat; past semesters' exam ranges count as your own records; this semester's official schedule becomes a past record when you start the next one.
- **Checked in the browser (phone):** pasted a 5-line date sheet → 5 papers read; predicted 2–8 Mar to 12–19 Mar; travel Sat 20 Mar, booking opens Tue 19 Jan (31 days); chat answered both questions without AI. Fixed: paper rows overflowed on phones; exam and travel bands overlapped on the timeline.
- **Tests:** 240 core (11 predictor, 7 exam phrases), 80 web (15 date reading, 3 chat).
- **Next:** college calendar upload + local holidays asked again next year (feature 4 of 8), done the same day.

## 2026-12-19: Bunty's AI helper, 20 a day (Phase 1 remaining feature 2 of 8, done)

- **Built:** messages Bunty's phrases miss go to `/api/bunty` (ADR 0028). The AI rewrites them into Bunty's own phrases, which his code applies with Undo; it can't change data any other way. 20 AI messages a day per student on KYA KARU's key ("✨ 17 of 20 AI chats left today · phrases unlimited"); the student's own key removes the limit and lets Bunty talk about anything. Off-topic on KYA KARU's key suggests adding your own key, with a button. Stress goes to Tele-MANAS 14416.
- **Tested with the founder's free Gemini key:** two-day "sir nahi aaye the" marked the right days after a fix; off-topic and wellbeing replies worked.
- **Phrases grew** from what the AI test showed: day ranges, late/proxy, "9 baje wali class", "attend nahi kar paya"; several-day or contradictory sentences now go to the AI instead of being guessed (222 core, 62 web tests).
- **Learned:** the light Gemini model mixes up "this Monday" and "last Monday"; weekday names in the facts plus a past-tense check in code fix it.
- **Next:** exam & trip-home predictor (feature 3 of 8), done the same day.

## 2026-12-19: Talk to Bunty: phrases and voice (Phase 1 remaining feature 2 of 8, first half)

- **Built:** `/attendance/chat` (ADR 0027). Students type or press 🎤 and speak in English, Hindi or Hinglish. About 60 common phrases work with no AI and no internet: marking ("aaj sir nahi aaye", "पहली दो नहीं गया, बाकी गया"), planning ("sirf third class jaunga"), the calendar ("25 को लोकल छुट्टी है", "mid sem exams 15 se 22 feb tak") and questions ("kitne bunk bache?", "25 se 28 ghar ja sakta hoon?"). Marks apply at once with Undo. The floating Bunty and a new "Talk to Bunty" tile open the chat; a phrase guide shows on the first visit and behind 💡.
- **Core:** `attendance/phrases.ts` with 85 phrase tests (209 core tests in total); web chat tests on the sample data (48 web tests).
- **Saved:** day plans said to Bunty (`dayPlans`, the Today planner starts from them) and local holidays (`local: true`, for next year's yes/no question).
- **Found while checking:** "tomorrow" was being turned into yesterday when marking; a plan and the bunk answer called everything "safe" while OS was under target. Both fixed.
- **Still to do for the chat:** the AI layer for sentences the rules miss (founder's call on daily limit and privacy).

## 2026-12-19: Leave planner (Phase 1 remaining feature 1 of 8)

- **Built:** `/attendance/leave`. Pick dates (or Tomorrow / Next 3 days / Long weekend / Next week) and see every class missed, each subject's % now → after, and Bunty's verdict. "How many days can I take off?" for this month, next month or the whole semester. Trips can be saved, edited and deleted; Today's safe bunks, the day planner and Bunty's brief then plan around them.
- **Core:** `leaveSessions`, `leaveImpact`, `bestDaysOff`, `withPlannedLeave` with 9 tests (124 core tests in total).
- **Found while checking:** a subject at 62% was labelled "Safe" because it could still recover by the semester's end. Added a "Below for now" status. Also renamed "Back on" to "Last day away", and the screen now recognises an already-saved trip so it can't be saved twice.
- **Founder notes queued:** local holidays that Bunty asks about again next year (with the college calendar step), and a much larger set of Hinglish/English Bunty lines (with the chat step).
- **Next:** chat with Bunty.

## 2026-12-19: Labs count as one class

- Founder: at their college a long lab counts as **one** class. Recorded as ADR 0026.
- Photo/file reading no longer turns a 3- or 4-period lab into ×3/×4; the timetable editor defaults every class to 1 with the hint "A lab usually counts once. Raise it if your college counts every hour." Sample data updated. Saved classes keep their weight.
- 38 web tests pass.

## 2026-12-19: First real photo read (free Gemini key)

- Founder added a free Gemini key in `apps/web/.env.local` (git-ignored; `PHOTO_READERS=gemini` so nothing bills Claude while testing).
- First try failed: Google said `gemini-helium` was "experiencing high demand" (503), which the app showed as "Something went wrong". **Fixed:** busy answers now say busy, and each key tries backup models (`gemini-3.5-flash-lite`) first. 38 web tests.
- Second and third tries worked through the normal upload screen in ~30–40 s: 30 of 30 classes, codes, rooms, breaks skipped, batch note. Miss: three-period labs end one period early; the student corrects it on Check it.
- **Real college photo (founder's B.Tech IT 4th sem, angled notice-board photo):** `gemini-helium` read all 22 classes correctly, including two 4-period merged lab cells (1:10–5:00 PM), full subject names from the legend, and a note about the DBMS/OOPM lab batches. Not saved; the founder's sample data is unchanged.
- **Next:** photos from more colleges (handwritten, blurry, rotated); decide how many classes a long lab counts as.

## 2026-12-19: Photo reader chain, own AI keys, files without AI

- Founder: "what if my account runs out?", "can't there be a free default AI?", "let students use their own Gemini/ChatGPT/DeepSeek key", "PDF, Word, CSV too", and on cost: the founder pays while testing; once public, the student's own key pays (or it's free). Recorded as [ADR 0025](decisions/0025-photo-reader-chain-own-keys-files.md).
- Checked current provider docs: a chat subscription isn't an API key; Gemini's free plan may use content to improve Google's products; Google says keep keys off web pages; Gemini, OpenAI and DeepSeek all take the OpenAI chat format with an image.
- **Built:** reader chain (KYA KARU's Claude → free Gemini → student's key, `PHOTO_READERS`, `PHOTO_FREE_LIMIT`); "Use your own AI" sheet (key kept on the device only); Excel/Word/CSV/PDF read on the phone (merged lab cells, legends, PDFs rebuilt from word positions; scanned PDFs go to the AI); new messages ("photo reader is off", "your key didn't work", "out of credit", "busy"); `apps/web/.env.example`. 35 web tests (was 7).
- **Found:** an empty `PHOTO_FREE_LIMIT` meant "0 free photos" (fixed); Windows' zip tool writes backslash paths, which made my handmade test Excel file unreadable (the app was fine).
- **Not done:** no real AI call yet with any provider; on-device text recognition for photos (possible later, would reuse the table reader); a free-photo limit that can't be bypassed needs sign-in.

## 2026-12-19: Active Bunty, own target, photo timetable, exceptions, desktop layout

- Founder asks: rough end dates ("2nd week of July"), the student's own target vs the college 75%, timetable from a photo with a confirm step, visible tools (the bottom links weren't recognisably clickable), an always-watching Bunty who pops up on skips in Hinglish and English, exceptions for lenient professors, and a **web-first** product with the mobile app paused.
- Decisions: [ADR 0020](decisions/0020-web-first-mobile-app-paused.md) web first, [0021](decisions/0021-own-attendance-target.md) own target + rough dates, [0022](decisions/0022-active-bunty.md) active Bunty (rule-based now, LLM chat later), [0023](decisions/0023-timetable-photo-claude.md) photo reading with Claude, [0024](decisions/0024-lenient-professor-exceptions.md) exceptions.
- **Core:** `calendar/rough.ts`, `attendance/target.ts`, `attendance/reaction.ts`, and a `relaxed` flag through suggestions and day plans. 114 tests.
- **App:** desktop side menu and two-column Today; "Bunty's tools" grid near the top (graph, timetable, photo, subjects, holidays, semesters, dates & target, Bunty settings); Bunty pop-ups with Undo / "Okay, I'll go"; three modes and two languages; Ask Bunty brief; semester setup with rough date and My target; photo upload → Claude → "Check it" review → save; lenient-professor switch and ⭐ test/viva flag. Web app gets Vitest (7 tests for the photo conversion).
- **Fixed during checks:** sheets drawn under the sticky column on desktop (now portalled to the page body); "13 classs"; the day planner calling a subject already below target "safe"; the Ask Bunty button covering Save buttons; phone layout pushing class marking far down; a 3-hour lab counting as 1 when its later hours had no period; the timetable editor showing old and new classes together after a mid-semester change; deleting or replacing a marked class would have dropped its past attendance (now it ends yesterday instead).
- **Not done:** live photo reading needs Anthropic credentials on the server and hasn't been tried on real timetables; Bunty's chat; leave planner; reminders; exam & trip-home predictor.
- **Next:** founder review in the browser; then the leave planner and Bunty chat.

## 2026-12-19: Past semesters and the year view

- Founder: "Yes, keep them" (past semesters, for a year graph), and "make it user friendly". Recorded as [ADR 0018](decisions/0018-keep-past-semesters.md); the spec's open question is closed.
- **Storage:** `history` list in the device document. A finished semester is a full copy (so its graphs recompute exactly); older semesters can be typed in as attended/held numbers. Existing saved data gets an empty history automatically.
- **Screens:** My semesters (`/attendance/semesters`), linked from Today and the graph. The graph gains **Year** and **All sems** ranges ("Your journey"), and `?sem=<id>` opens a past semester read-only. Sample data now includes three past semesters (two full, one typed in).
- **Charts:** semesters never overlap in time, so the timeline is one series with gaps, named directly, rather than a colour per semester; this works for 8 or 10 semesters without running out of distinct colours.
- **Friendliness:** a Bunty line under the numbers says in one sentence what they mean; short range labels that fit a phone; plain button names ("Next sem →", "Add an older semester"); deleting asks first.
- **Fixed during the phone check:** the add button overlapped the title, "Start next →" wrapped onto two lines, and Bunty said "this semester" when no semester was running.
- **Next:** founder review. Then the remaining Phase 1 features (photo timetable, leave planner, exam & trip-home predictor, reminders, Bunty chat), then the full website (ADR 0019).

## 2026-12-19: Semester graph

- Founder asked for a **"Semester graph"**: the rate of attending classes against an **ideal rate**, with several ideal options.
- **Core** (`attendance/trend.ts`): running % per day (overall and per subject, starting from mid-semester baselines), weekly rates, `paceFor` (share of remaining classes needed to finish at a target; integer maths, brute-force tested) and `projectFinal`. 93 tests.
- **Screen** `/attendance/graph`: subject and range filters; ideal-rate picker (Minimum / Safe / 85% / 90% / Every class / Custom), saved; four headline tiles; attendance-over-time line with minimum and ideal lines, pace projections and crosshair tooltip; week-by-week bars; every-subject bars; table view. Indigo "Semester graph" card added to the Today screen.
- **Charts** follow the dataviz method: one y-axis, 2px lines, rounded bars on the baseline, direct labels on reference lines, tooltips that list every series, a table view. Running the palette validator showed the **subject colours failed** (a grey slot with too little colour, two cyans below 3:1 contrast); replaced with a validated set, and saved subjects are moved to the new colours automatically.
- Learned: the first tooltip covered the line it described; tooltips now sit beside the crosshair in the half of the chart the data isn't in.
- **Next:** founder review; year / past-semester view needs a decision on keeping past semesters.

## 2026-12-19: Attendance setup screens and marking (Phase 1 UI)

- Founder asked for a good UI where **everything can be added, edited and deleted** (semester, subjects, time slots, weekly timetable, dates), and for holidays to come from **one popular Indian calendar** covering every religion.
- Decisions: holiday data from drikpanchang's Indian calendar, spot-checked against timeanddate, each festival tagged with religion and type ([ADR 0016](decisions/0016-holidays-from-indian-calendar.md)); student data stored on the device for now behind one store module ([ADR 0017](decisions/0017-local-first-storage.md)).
- **Data:** India **2026 and 2027** lists, 48 entries each across National, Hindu, Muslim, Christian, Sikh, Jain, Buddhist, Parsi and regional festivals. The 17 national holidays are on by default; the rest are suggestions the student switches on.
- **Core:** `timetable.ts` (period timings, default Indian college day, clash detection, periods a lab covers) and `records.ts` (marks + mid-semester baseline → A/H/R per subject, "forgot to mark" list). 86 tests.
- **App screens** (`/attendance/setup/*`): setup hub with a progress ring and "Fill sample data" / "Start over"; **semester** (dates, minimum %, Saturday rule, emergency bunks, medical-leave rule, live working-days count); **subjects** (add/edit/delete, colour, type, own minimum, mid-semester start numbers); **timetable** (week-at-a-glance colour grid, day view with free periods, add/edit/delete classes in a bottom sheet, quick period picking, lab weight, clash warnings, copy a day to other days, editable period timings and breaks); **holidays & calendar** (working-days counter, colour-coded month calendar, tap a day to mark holiday / exams / vacation / working day, college dates list, Indian holidays with on/off switches).
- **Today screen** now runs on the student's data: overall % and safe bunks, week date strip, "forgot to mark" nudge, per-class marking (Went / Bunked / No class / Leave), "went to all" / "bunked all", and Bunty's **plan the day**: tap classes between Going and Skip and see each subject's % before and after.
- Checked at 375px in the browser: every screen, marking, adding an exam week from the calendar, editing a lab. Fixed: period time boxes were too narrow; buttons wrapped; a below-minimum subject still showed "bunks left"; December had no Christmas until the 2026 list was added.
- **Next:** founder review of the screens; then graphs (spec §4.6), the leave planner, and the timetable photo reader.

## 2026-12-19: India calendar, working days, part-day plans

- Founder's additions, written into the [Phase 1 spec](phases/phase-1-attendance.md): **India first**, with national and festival holidays built in and the student's own college calendar on top; real **working days** (minus Sundays, Saturday rule, holidays, exams); **attend part of a day** ("skip the first 2, go for the last 2"); a ready **marking sheet** generated from the timetable photo; **Google Calendar**; and Bunty's scope limited to attendance and classes.
- Decisions: built-in DoPT national holiday list + college calendar overrides ([ADR 0014](decisions/0014-india-holiday-calendar.md)); Google Calendar via a private subscription link first, two-way sign-in later because Google's sensitive-scope verification caps unverified apps at 100 users ([ADR 0015](decisions/0015-google-calendar-integration.md)).
- Built in core: the **calendar engine** (working days, compensatory days, timetable changes, sessions, R) with the **India 2027 holiday list**, and the **day planner** (`planDay`, `recommendDay`). 68 tests in total.
  - Learned: the 2027 list could only be read from secondary sites (two agreed on all 17 dates); the data file is flagged `verified: false` and a test checks every date against its printed weekday.
- **Next:** the timetable + semester setup screens and storage (`packages/db`, offline), so the Today screen runs on the student's own data.

## 2026-12-19: Workspace scaffolded, attendance maths built

- Founder set the **primary design rule: attraction first** ([ADR 0012](decisions/0012-attraction-first-design.md)). Claude adds animations, hover effects and trending touches without asking; the founder removes what they don't like. Every addition is logged in [design/additions.md](design/additions.md). Recorded in CLAUDE.md and project memory.
- **Monorepo scaffolded** ([ADR 0013](decisions/0013-monorepo-scaffold-conventions.md)): pnpm 10 via Corepack, Turborepo, TypeScript 6 (7 can't type-check Next builds yet), Next.js 16, React 19, Tailwind 4, Vitest 5. Workflow doc: [05-workflows.md](05-workflows.md).
- **`packages/core`**: the feature registry (`features.ts`, ADR 0011) and the Phase 1 attendance maths: summary numbers, safe skips, recovery, skip simulation, session tally (weights, extra classes, excused policy) and go/skip suggestions. 34 tests, including brute-force checks over 7,722 inputs.
  - Learned: the brute-force test caught a bug in the spec's safe-skips formula: it could promise more skips than there are classes left. Fixed with a cap at R; spec updated.
- **`apps/web`**: mobile-first app shell with the fixed bottom bar (Home · Ask Sheru · Squad · Me), home screen, Squad hub built from the registry, and the attendance Today screen running on core with demo data. Builds clean; checked at 375px with no overflow and no console errors.
- **Next:** Phase 1 data: timetable, semester and holidays → generated sessions (`R`), then marking (offline-first) and `packages/db`.

## 2026-12-19: Project kickoff

- Defined the idea: an AI-first companion for hostelers covering attendance, money, food, resources, career and hostel life. See [vision](01-vision.md).
- Proposed additions to the original idea: bunk calculator, UPI SMS expense capture, roommate bill splitting, daily brief, hostel-life tools, wellbeing, and a single "Kya Karu?" orchestrator assistant.
- Set up documentation system: ADRs ([0001](decisions/0001-record-decisions.md)), agent docs, this build log.
- Platform decided: **mobile-first PWA** ([ADR 0002](decisions/0002-platform-pwa-first.md)). Consequences: offline-first data entry, web push for reminders, UPI SMS auto-capture deferred to a future native app.
- Founder delegated tech choices ("decide along the way"). Baseline stack set: TypeScript monorepo, Next.js PWA, Supabase Postgres + Drizzle, Vercel ([ADR 0003](decisions/0003-initial-tech-stack.md)). Agent architecture: Claude Messages API + Tool Runner for interactive agents, Managed Agents as the candidate for background research agents ([ADR 0004](decisions/0004-agent-architecture.md)). Rule for future tech added to [03-tech-stack.md](03-tech-stack.md#how-we-add-new-tech).
- Phase 1 scope locked by the founder: **attendance & classes only** ([ADR 0005](decisions/0005-phase-1-scope-attendance.md)). Full spec written: [phase-1-attendance.md](phases/phase-1-attendance.md): timetable by table or photo, session statuses incl. "went but class didn't happen", exact formulas for safe skips and recovery, go/skip suggestions, leave planner, graphs, Hinglish-capable attendance assistant.
- Founder added the **exam schedule & trip-home predictor** to Phase 1 ([ADR 0006](decisions/0006-exam-trip-predictor-in-phase-1.md), [spec §4.9](phases/phase-1-attendance.md#49-exam-schedule--trip-home-predictor)): upload seniors' / past exam schedules → predicted exam and vacation date ranges → when to go home and when to book tickets. First version uses rules + statistics, not ML.
- **Personal first:** Version 1 is a private, personal assistant; students share schedules with each other on WhatsApp. Shared timetables and crowdsourced exam schedules move to **Version 2 (social)** ([ADR 0007](decisions/0007-personal-first-social-in-v2.md)). Added "Share to KYA KARU" (Android share menu) so WhatsApp photos upload in one step.
- **Design exploration:** built both founder-supplied landing briefs (`design/explorations/01-novu`, `02-vanguard`) and checked them at desktop and phone sizes ([write-up](design/01-landing-explorations.md)). Design 1's scroll-orbit only runs on desktop; Design 2's video shows franchise characters and uses a demo font, so it's unusable. Recommended Design 1's visual language rebuilt mobile-first with a KYA KARU mascot ([ADR 0008](decisions/0008-visual-direction.md), proposed). Founder rule recorded: the chosen theme carries the whole mobile app.
  - Learned: when the Vite dev server starts from the repo root, Tailwind v3 resolves its config and `content` globs from the cwd; fixed with an explicit config path in `postcss.config.js` and `content.relative: true`.
- Founder **approved the visual direction** (ADR 0008 accepted).
- **Mascot brief** written ([02-mascot.md](design/02-mascot.md)): three concepts (Indie campus dog ⭐, palm squirrel, campus cat); character, outfit (hoodie, college ID lanyard, earphones, backpack), Hinglish voice, 12 reactions mapped to app states, asset specs (loops under 800 KB for cheap phones), and a full prompt pack for image and video generation. Proposed switching the brand accent from orange to electric indigo so it doesn't clash with red/amber/green attendance statuses.
- Founder chose the mascot: **Sheru, the Indie campus dog**, with **electric indigo `#5B3DF5`** as the brand accent ([ADR 0009](decisions/0009-mascot-sheru.md)). Mascot doc finalised to v1.0.
- **Mascot squad** (founder's idea, [ADR 0010](decisions/0010-mascot-squad.md)): Sheru leads as the primary mascot and "Kya Karu?" assistant; each feature gets its own guide, one per agent. Proposed cast: Bunty 🐓 (attendance), Gilli 🐿️ (money), Gajju 🐘 (resources), Cheeku 🦅 (opportunities), Mausi 🐈 (food), Kachhu 🐢 (wellbeing). Only one guide per screen.
- **Home page prototype** built (`design/prototypes/home/`, [spec](design/03-home-page.md)): hero with rotating student questions, giant KYA KARU? wordmark, "College में हूँ, अब क्या करूँ?" and Sheru; dilemma marquee; the squad; Phase 1 spotlight with a phone mock of the Today screen; the idea; the vision roadmap; an indigo "Ask Sheru." call-to-action; a footer with an outlined wordmark and Sheru asleep on it. Mascot slots show emoji placeholders until renders are dropped into `assets/mascots/`. Checked at 375px and desktop.
  - Learned: size giant wordmarks from their measured em-width (`calc((100vw - 2·pad) / width-in-em)`) so they fill the screen exactly; a guessed vw value overflowed and widened the page on phones.
- Founder **approved the squad cast** (ADR 0010 fully accepted).
- Founder asked to always keep room for future features. Recorded as [ADR 0011](decisions/0011-pluggable-feature-modules.md): every feature is a self-contained module (core / db / agents / screens) listed in one feature registry that drives navigation, the Squad hub, home page cards and the orchestrator. Bottom nav stays fixed (Home · Ask Sheru · Squad · Me). Checklist: [adding-a-feature.md](adding-a-feature.md).
- **Next:** founder generates and approves Sheru's master still (prompt in [02-mascot.md §7.1](design/02-mascot.md)) → reactions and loops. In parallel: mobile style guide → scaffold the monorepo and build the attendance maths in `packages/core`.

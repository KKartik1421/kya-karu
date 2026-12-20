# KYA KARU mascot

**Status:** v1.0, concept, name and accent decided ([ADR 0009](../decisions/0009-mascot-sheru.md)) · **Last updated:** 2026-12-19 · **Visual direction:** [ADR 0008](../decisions/0008-visual-direction.md)

> The mascot is the face of KYA KARU: the friend who knows your timetable, your attendance and when you can (and can't) skip. It appears in the assistant chat, on the Today screen, in empty states, notifications, WhatsApp share images and the landing page.

---

> **Update 2026-12-19 ([ADR 0036](../decisions/0036-sheru-is-a-lion.md)): Sheru is a lion.** The founder generated him in Gemini: an original lion with amber tinted glasses, a cream varsity jacket with charcoal leather sleeves and a paw patch, white tee, khaki cargo pants and cream-and-tan high-tops, on a warm cream studio background. The dog concept and prompts below are kept for history. New prompts for Sheru's 360° clip and every squad member: [04-character-prompts.md](04-character-prompts.md).
>
> ### Media pipeline
> Files live in `apps/web/public/mascots/` and each guide's files are registered in `apps/web/lib/mascots.ts`. ffmpeg (any build) does the clean-up:
> ```
> # scroll clip for desktop: blend out the corner mark, no audio, every frame a keyframe
> ffmpeg -i in.mp4 -an -vf "delogo=x=568:y=1128:w=60:h=60" -c:v libx264 -preset slow -crf 25 -g 1 -pix_fmt yuv420p -movflags +faststart sheru-orbit.mp4
> # seamless loop for phones and squad cards: forward then backward ("boomerang")
> ffmpeg -i in.mp4 -an -filter_complex "[0]delogo=x=568:y=1128:w=60:h=60,scale=540:-2,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1[v]" -map "[v]" -c:v libx264 -preset slow -crf 28 -pix_fmt yuv420p -movflags +faststart bunty-loop.mp4
> # poster (first frame)
> ffmpeg -i in.mp4 -vf "delogo=x=568:y=1128:w=60:h=60,scale=720:-2" -frames:v 1 -c:v libwebp -quality 80 sheru-poster.webp
> ```
> The `delogo` box is for Gemini's 720×1280 portrait clips (sparkle at bottom-right); check the corner of each new clip first. The invisible SynthID mark stays.
> On the page, clips sit on a wrapper with `mix-blend-mode: multiply` and a slight `brightness` lift, so Gemini's cream backdrop melts into our bone background.
>
> **Generated so far:** Sheru (still, wave clip, 360° orbit clip), Bunty (still, idle loop).

## 1. Requirements

- **Instantly lovable** to Indian college students, and an animal they recognise from campus life.
- **Feels like a friend**, not a teacher or a corporate bot. Honest, chill, a bit funny.
- **Original**: must not resemble any existing cartoon/franchise character or brand mascot.
- **Works small**: readable as a 40px chat avatar and as a full-body hero.
- **Matches the visual direction**: photoreal 3D animal in streetwear on a plain warm bone-white studio backdrop, soft floor shadow, warm grade, light film grain (the style of design exploration 01, with our own character).
- **Expressive**: needs about a dozen clear reactions that map to app states (§5).

## 2. Concepts

| | Concept | Why it works | Risks |
|---|---|---|---|
| **A ⭐ (recommended)** | **Indie campus dog**: the Indian street dog every hostel has, that students feed, name and love | Every Indian student knows "the hostel dog". Loyal = trustworthy; always around campus = knows every class. Natural "friend" energy; fits Hinglish banter. | Must avoid looking like famous cartoon dogs; photoreal style helps. |
| B | **Indian palm squirrel (gilhari)**: the striped squirrel darting around every campus | Quick, clever, iconic stripes; "collects and saves" fits money/resources in later phases. | Reads as cute helper rather than friend; tiny proportions make outfits and expressions harder. |
| C | **Campus cat** | Chill, sleeps a lot, so it fits the "bunk" vibe and has strong meme appeal. | Cats read aloof; a mascot that sometimes has to say "go to class today" needs warmth and loyalty. |

**Chosen: A, the Indie campus dog** (founder, 2026-12-19). It carries both jobs: chilling with you when a skip is safe, and dragging you to class when it isn't.

## 3. Character (concept A)

**Name: Sheru** (classic Indian dog name, "little lion"; everyone knows it). Tiffin and Bunty were considered.

**Look**
- Young-adult Indie dog, slim and athletic, standing upright like a person.
- Short fawn-tan coat, white chest and muzzle, upright ears with slightly soft tips, warm amber eyes, a confident half-smile.
- **Outfit (the hosteler uniform):**
  - oversized heather-grey college hoodie with a small accent-colour **"KK"** chest patch;
  - **college ID card on an accent-colour lanyard** (the most recognisable Indian-student detail);
  - wired white earphones hanging from the hood;
  - black backpack on one shoulder;
  - baggy cargo trousers, chunky white sneakers with accent-colour laces.
- **One accent colour** on the patch, lanyard and laces only, the same as the app's brand accent.

**Accent colour: electric indigo `#5B3DF5`** (decided). Design exploration 01 used orange, but orange sits between the attendance status colours red (must go) and amber (your call) and would blur their meaning. Indigo stays clearly distinct from red / amber / green and looks bold on the bone background.

**Personality and voice**
- A smart, chill senior: knows the system, on your side, never preachy.
- Honest with numbers: never lies to make you feel good.
- Hinglish by default, English if the student prefers. Doesn't assume the student's gender; uses the name or "yaar".

| State | Sample line |
|---|---|
| Can skip | "Aaj chill kar, DBMS mein 6 bunk bache hain. 😎" |
| Your call | "Skip kar sakta hai, but buffer kam ho raha hai. Teri marzi." |
| Must go | "Uth ja yaar, OS 74% pe hai. Aaj toh jaana padega." |
| Recovered | "Back above 75%! Ab thoda saans le sakte hain." |
| Trip home | "Booking 14 March ko khulegi. Reminder laga diya." |

## 4. Style rules

- Backdrop for every asset: plain seamless **warm bone-white `#E9E6E1`** with a soft floor shadow. This is also the app background, so stills sit on screens with **no cut-out needed**.
- Same lighting everywhere: soft key light from front-left, warm grade, subtle grain.
- Same outfit in every pose (the outfit *is* the brand), except specific props (lamp, suitcase) listed per pose.
- No text in images except the "KK" patch. No real brands or logos.

## 5. Reaction set (what the app needs)

| # | Reaction | Pose | Used for |
|---|---|---|---|
| 1 | **Hello** | Waving, relaxed stance, smiling | Onboarding, home greeting |
| 2 | **Chill** (can skip) | Sitting on a beanbag, earphones in, eyes half-closed, thumbs up | 🟢 Can skip |
| 3 | **Your call** | Shrugging, palms up, one eyebrow raised | 🟡 Your call |
| 4 | **Must go** | Sprinting, backpack bouncing, a slice of toast in its mouth | 🔴 Must go |
| 5 | **Danger** | Ears back, nervous sweat drop, clutching a notebook to its chest | Below minimum |
| 6 | **Celebrate** | Jumping mid-air, fist up, tail wagging | Back above minimum, streaks |
| 7 | **Thinking** | Paw on chin, eyes up | Assistant thinking / loading |
| 8 | **Exam mode** | At a desk with a desk lamp and a cutting-chai glass, focused | Exam period, study planner |
| 9 | **Going home** | Rolling suitcase, holding a paper train ticket, big smile | Trip-home predictor |
| 10 | **Sleeping** | Curled up asleep on the hoodie hood, tail wrapped | Night / empty states |
| 11 | **Confused** | Head tilt, one ear up, holding a phone | Errors, offline |
| 12 | **Marked!** | Holding a phone toward the viewer, wink | Day marked, confirmation |

Plus a **head-and-shoulders portrait** for the chat avatar (works in a 40px circle).

## 6. Asset specs

| Asset | Format | Size | Notes |
|---|---|---|---|
| Master full-body still | PNG (source) + WebP | 2048 px tall | The reference for everything else |
| Turnaround sheet | PNG | 2048 × 1365 | Front, three-quarter, side, back |
| Reaction stills (×12) | WebP | 1024 px source; app serves 512 px | Bone backdrop, centred, consistent framing |
| Chat avatar | WebP | 256 × 256 | Head and shoulders |
| Reaction loops (key states: hello, chill, must go, celebrate, thinking) | MP4 (H.264) + WebM, muted, seamless loop | 720 × 720, 3–5 s | **Under 800 KB each** (cheap phones, mobile data) |
| Landing hero video | MP4 | 1280 × 720, ~10 s | Walk in place while the camera orbits (desktop landing page only) |

## 7. Prompt pack (for Higgsfield image / Kling video)

Generate the **master** first, get it approved, then generate everything else with the generator's **character-reference / consistency feature** pointing at the approved master, so the character stays identical.

### 7.1 Master still
> Photoreal 3D character render of an original mascot: a young adult Indian street dog (Indie / pariah breed) standing upright like a college student. Slim athletic build, short fawn-tan coat with a white chest and muzzle, upright ears with slightly soft tips, warm amber eyes, friendly confident half-smile. Wearing an oversized heather-grey hoodie with a small electric indigo (#5B3DF5) "KK" chest patch, a college ID card on an electric indigo lanyard around the neck, wired white earphones hanging from the hood, a black backpack on one shoulder, baggy beige cargo trousers, chunky white sneakers with electric indigo laces. Full body, centred, standing relaxed with one paw in the hoodie pocket. Plain seamless warm bone-white studio backdrop (#E9E6E1), soft floor shadow, soft key light from front-left, warm colour grade, subtle film grain, ultra-detailed fur and fabric, 85mm lens. No other text, no logos.

### 7.2 Turnaround sheet
> Character turnaround sheet of the same character from the reference image: front, three-quarter, side profile and back views side by side, identical outfit and proportions, same plain warm bone-white backdrop (#E9E6E1), same lighting, full body, evenly spaced.

### 7.3 Reaction stills
Template: *"The same character from the reference image, identical face, fur and outfit, **[POSE]**. Same plain seamless warm bone-white studio backdrop (#E9E6E1), soft floor shadow, soft key light from front-left, warm grade, subtle film grain. **[FRAMING]**. No text, no logos."*

| # | [POSE] | [FRAMING] |
|---|---|---|
| 1 | waving at the viewer with one paw, relaxed smile | Full body, centred |
| 2 | sitting back on a grey beanbag, white earphones in, eyes half-closed, giving a lazy thumbs up | Full body, centred |
| 3 | shrugging with both palms up, one eyebrow raised, playful smirk | Three-quarter body |
| 4 | sprinting toward the viewer, backpack bouncing, a slice of toast in its mouth, ears flying back | Full body, dynamic |
| 5 | ears pressed back, a single nervous sweat drop, clutching a spiral notebook to its chest | Three-quarter body |
| 6 | jumping mid-air with one fist up, tail wagging, big open-mouth smile | Full body, centred |
| 7 | paw on chin, eyes looking up thoughtfully | Head and torso |
| 8 | sitting at a simple wooden desk with a small desk lamp and a glass of cutting chai, writing in a notebook, focused | Three-quarter, desk visible |
| 9 | pulling a small rolling suitcase, holding up a paper train ticket, big happy smile | Full body |
| 10 | curled up asleep on the floor, hood up, tail wrapped around its body | Full body, low angle |
| 11 | head tilted, one ear up, looking confused at a phone in its paw | Head and torso |
| 12 | holding a phone toward the viewer, winking | Head and torso |
| Avatar | facing the viewer, friendly half-smile | Head and shoulders, centred, room around the ears |

### 7.4 Reaction loops (image-to-video, from the matching still)
Template: *"Seamless loop, **[MOTION]**. Camera locked off, no camera movement. Backdrop stays plain bone-white. 4 seconds, ends exactly where it starts."*

| Loop | [MOTION] |
|---|---|
| Hello | waves twice, blinks, ear twitch, gentle breathing |
| Chill | slow head bob to music, tail sways, eyes stay half-closed |
| Must go | runs in place like on a treadmill, backpack bouncing, toast flapping |
| Celebrate | small hop, fist pump, tail wags fast |
| Thinking | taps chin with one finger, eyes move side to side |

### 7.5 Landing hero (like design exploration 01's orbit)
> The character walks in place at a steady pace (treadmill-style; body always facing the same way, paws in hoodie pocket, lanyard and ears bob). Only the camera moves: it starts on a low-angle front close-up of head and shoulders, orbits to the left profile, behind (showing a large electric indigo "KK" on the back of the hoodie), to the right profile while pulling back to show the full body, and ends on a front full-body view. Plain bone-white seamless studio, soft floor shadow, warm grade, film grain. 10 seconds, 24 fps, single continuous shot.

## 8. Originality checklist (before approving the master)
- [ ] Doesn't resemble any famous cartoon or franchise dog, or a brand mascot.
- [ ] No real logos or brand marks anywhere in the outfit.
- [ ] Reverse image search on the master shows no close match.
- [ ] Generator's licence terms allow commercial use of the outputs.

## 8b. The squad (added 2026-12-19, [ADR 0010](../decisions/0010-mascot-squad.md))

Sheru is the **primary** mascot. Each feature has its **own guide**, drawn in exactly the same style (photoreal 3D, bone studio, grey "KK" hoodie with indigo details) plus one signature prop. Only one guide appears per screen.

| Guide | Animal | Feature | Prop | Sample line |
|---|---|---|---|---|
| **Sheru** | Lion (was Indie dog, ADR 0036) | Primary, "Kya Karu?" assistant | ID lanyard | "Bol, kya scene hai? Main sahi dost bhejta hoon." |
| **Bunty** | Rooster | Attendance & classes | Alarm clock | "OS 74% pe hai. Uth ja, aaj jaana padega. ⏰" |
| **Gilli** | Palm squirrel | Money | Coin pouch | "Is mahine ₹1,240 bache hain. Zomato thoda kam kar." |
| **Mausi** | Campus cat | Food | Tiffin box | "Mess mein dal-chawal hai? Saath mein ek ande ka order kar le." |
| **Gajju** | Elephant | Help me study: resources, study hours, focus mode (ADR 0037) | Notebooks | "DBMS ke 5 saal ke PYQs mil gaye. Normalisation har baar aata hai." |
| **Cheeku** | Black kite | Future & opportunities: internships, jobs, hackathons, competitions, exams, skills | Binoculars | "Ek paid internship mili, deadline Friday. Apply kar?" |
| **Kachhu** | Turtle | Wellbeing | Cushion | "Thoda ruk. Saans le. Sab ho jayega." |

**Generating a guide:** reuse the §7.1 master prompt and swap the animal description and the prop, e.g. for Bunty: *"…an original mascot: a young adult Indian rooster with glossy rust-red and golden feathers, a bright red comb and an iridescent dark-green tail, standing upright like a college student… holding a small vintage twin-bell alarm clock…"* Keep everything else (outfit, backdrop, lighting, grain) identical so the squad looks like one family.

## 9. Decisions
- Concept: **Indie campus dog**. Name: **Sheru**. Accent: **electric indigo #5B3DF5**. See [ADR 0009](../decisions/0009-mascot-sheru.md).

## 10. Next steps
1. Generate the master still (§7.1); run the originality checklist (§8); approve.
2. Generate the turnaround sheet and the 12 reaction stills plus the avatar, using the approved master as character reference.
3. Generate the five reaction loops; compress each under 800 KB.
4. Store approved assets in `design/mascot/` (sources) and note them here.

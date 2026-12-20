# Character prompts (Gemini): Sheru and the squad

Ready-to-paste prompts for Gemini (image, then video). Everything shares one look so the squad reads as one family next to Sheru ([ADR 0036](../decisions/0036-sheru-is-a-lion.md), [ADR 0010](../decisions/0010-mascot-squad.md)).

**How to use**
1. **Image first.** Paste a character's *image prompt*. Regenerate until you love it. Keep the best one.
2. **Then video.** Start a new Gemini video from that image (attach it as the reference / first frame) and paste the *video prompt*.
3. Send me the files (any watermark is fine; I clean the corner, re-encode and wire them in).
4. Portrait **9:16** for everything: it works on phones and slides left/right on desktop.

---

## The shared style (already built into every prompt below)

> Photoreal stylised 3D character, Pixar-quality fur/feathers/skin with fine detail, friendly confident expression, an original character (not based on any existing film, brand or franchise character). Full body, standing upright like a young Indian college student, natural proportions with a slightly larger head. Plain seamless warm cream studio background (#E9E6E1 to #DDD4C6), soft floor shadow, soft warm key light from the front-left, gentle rim light, subtle film grain. Clothes: a casual hosteler outfit in cream, charcoal and khaki, with one small electric-indigo (#5B3DF5) detail. No text, no letters, no numbers, no logos, no brand marks anywhere. Centered, whole body in frame with space above the head and below the feet.

---

## 1. Sheru: the 360° scroll clip (the big upgrade) ✅ generated, live on the homepage

This replaces the current hero clip. One continuous shot where the camera circles Sheru: scrolling down will spin the camera around him, scrolling up spins it back.

**Video prompt** (attach `sheru.webp` / your Sheru image as the reference):

> A single continuous 10-second shot, 24 fps, portrait 9:16, no cuts, no zoom jumps. The same lion character from the reference image: an original anthropomorphic lion with a full golden-brown mane, amber tinted rectangular glasses, a cream varsity jacket with charcoal leather sleeves and a paw patch, white t-shirt, khaki cargo pants and cream-and-tan high-top sneakers. He walks steadily IN PLACE, like on a treadmill, always staying in the exact center of the frame and always facing the same direction, hands in his pockets, mane and tail swaying gently with each step. Only the camera moves: it starts on a front view at chest height, then smoothly orbits a full 360 degrees around him at a constant speed (front → his left side → back, showing the back of the jacket → his right side → front again), ending on exactly the same front view it started on. In the last second he looks into the camera, lowers his glasses slightly and gives a small confident smile. The whole body stays in frame the entire time, feet visible. Plain seamless warm cream studio background with a soft floor shadow, soft warm studio light, subtle film grain. No text, no logos, no other characters, no camera shake.

**If the orbit wobbles or he walks out of frame:** regenerate, or try "the character stands on a slowly rotating turntable while the camera stays still" instead of the orbit line.

---

## 2. The squad

Each guide: one **image prompt**, then one **video prompt** (a 6-second seamless loop of their signature move, used on their squad card and in their part of the app).

**Video prompt template** (attach the guide's image, replace the bracket):

> A 6-second seamless loop, 24 fps, portrait 9:16, one continuous shot, static camera. The same character from the reference image, centered, full body in frame. [SIGNATURE MOVE]. The last frame matches the first frame so the clip loops perfectly. Plain seamless warm cream studio background, soft floor shadow, soft warm studio light, subtle film grain. No text, no logos, no other characters.

### 🐓 Bunty: attendance & classes ✅ still and idle loop generated, live on the homepage

**Image prompt**
> Photoreal stylised 3D character, Pixar-quality, an original anthropomorphic young rooster standing upright like an Indian college student: glossy rust-red and golden feathers, a bright red comb, an iridescent dark-green tail, alert cheeky eyes. Wearing an oversized charcoal hoodie with the hood down, khaki joggers, cream high-top sneakers, and a college ID card on an electric-indigo (#5B3DF5) lanyard around his neck. He holds a small vintage twin-bell alarm clock in one wing. Confident, slightly impatient expression, like he's about to say "uth ja, class hai". Full body, centered. Plain seamless warm cream studio background, soft floor shadow, soft warm key light, subtle film grain. No text, no logos, no brand marks.

**Signature move:** *He looks at the alarm clock, shakes it once, the bells ring and vibrate, he looks at the camera, taps the clock and gives a quick nod as if saying "chal, time ho gaya".*

### 🐿️ Gilli: money (Phase 2)

**Image prompt**
> Photoreal stylised 3D character, Pixar-quality, an original anthropomorphic Indian palm squirrel standing upright like a college student: soft grey-brown fur with three pale stripes down the back, a big fluffy tail, bright clever eyes. Wearing a cream puffer vest over a charcoal long-sleeve tee, khaki cargo shorts, cream sneakers, and a small crossbody bag with an electric-indigo (#5B3DF5) strap. She holds a smartphone in one paw and a single shiny coin in the other. Smart, thrifty, slightly smug smile. Full body, centered. Plain seamless warm cream studio background, soft floor shadow, soft warm key light, subtle film grain. No text, no logos, no brand marks, the phone screen is blank.

**Signature move:** *She flips the coin with her thumb, catches it, checks her phone, nods happily and slips the coin into her crossbody bag.*

### 🐘 Gajju: help me study, resources, study hours and focus mode (Phase 3)

**Image prompt**
> Photoreal stylised 3D character, Pixar-quality, an original anthropomorphic young elephant standing upright like a college student: soft grey skin with gentle wrinkles, big kind ears, a curious trunk, round thin-framed glasses. Wearing an oversized cream knit cardigan over a white tee, charcoal trousers, chunky cream sneakers, and big over-ear headphones resting around his neck with electric-indigo (#5B3DF5) ear cups. He carries a tall stack of spiral notebooks and loose printed notes against his chest. Calm, wise, helpful expression. Full body, centered. Plain seamless warm cream studio background, soft floor shadow, soft warm key light, subtle film grain. No text, no letters on the notebooks, no logos.

**Signature move:** *He lifts one notebook off the stack with his trunk, flips it open, pushes his glasses up with the trunk tip, smiles and offers the notebook toward the camera.*

### 🦅 Cheeku: your future, internships, jobs, hackathons, competitive exams & skills (Phase 3)

**Image prompt**
> Photoreal stylised 3D character, Pixar-quality, an original anthropomorphic black kite (Indian bird of prey) standing upright like a college student: sleek dark-brown feathers with lighter edges, a sharp yellow beak, keen focused eyes, a forked tail. Wearing a relaxed charcoal blazer over a cream tee, khaki chinos, cream sneakers, and an electric-indigo (#5B3DF5) pocket square. A slim laptop is tucked under one wing and a pair of small binoculars hangs around his neck. Sharp, ambitious, friendly expression. Full body, centered. Plain seamless warm cream studio background, soft floor shadow, soft warm key light, subtle film grain. No text, no logos, the laptop lid is plain.

**Signature move:** *He raises the binoculars, scans from left to right, spots something, lowers them with a grin and gives a confident thumbs-up with his wing.*

### 🐈 Mausi: food & diet (Phase 4)

**Image prompt**
> Photoreal stylised 3D character, Pixar-quality, an original anthropomorphic Indian campus cat standing upright like a caring senior: soft calico fur in orange, white and black patches, warm green eyes, a slightly bossy but loving expression. Wearing an oversized cream tee, a khaki apron with an electric-indigo (#5B3DF5) tie, charcoal joggers and cream slip-on sneakers. She holds a shiny three-tier steel tiffin box by its handle. Full body, centered. Plain seamless warm cream studio background, soft floor shadow, soft warm key light, subtle film grain. No text, no logos, no brand marks.

**Signature move:** *She lifts the tiffin lid, a little steam rises, she sniffs, nods approvingly, closes the lid and holds the tiffin out toward the camera as if saying "kha le pehle".*

### 🐢 Kachhu: wellbeing (Phase 4)

**Image prompt**
> Photoreal stylised 3D character, Pixar-quality, an original anthropomorphic Indian star tortoise standing upright like a calm college student: a domed shell with soft golden star patterns, gentle olive skin, slow sleepy-kind eyes. Wearing a big cozy cream knit sweater over the shell, a charcoal beanie, khaki lounge pants, cream sneakers, and holding a steel water bottle with an electric-indigo (#5B3DF5) cap. Peaceful, reassuring smile. Full body, centered. Plain seamless warm cream studio background, soft floor shadow, soft warm key light, subtle film grain. No text, no logos, no brand marks.

**Signature move:** *He closes his eyes, takes one slow deep breath (shoulders and shell rising and falling), opens his eyes, smiles softly and gives a small slow wave.*

---

## 3. Login page: Sheru at the hostel gate (replaced)

> **Replaced on 2026-12-20** by the founder's curtain design: Sheru pulls the login page down like a curtain. The prompts are in [05-login-page.md](05-login-page.md). The gate idea below is kept only for reference.

The sign-in screen (coming with accounts, so each student keeps their own plan). Sheru is the hostel gate guard who lets you in: everyone knows the gate register. Unlike the squad's plain studio, this one has a scene, so it feels like arriving somewhere.

**Image prompt** (attach your best Sheru image as the character reference):

> The same original anthropomorphic lion character from the reference image (full golden-brown mane, amber tinted rectangular glasses, cream varsity jacket with charcoal leather sleeves, white t-shirt, khaki cargo pants, cream-and-tan high-tops), sitting relaxed at a small worn wooden desk beside an Indian college hostel gate, one paw resting on a big open entry register with a pen, the other paw raised in a friendly wave toward the viewer, big welcoming grin. Behind him: a warm cream-painted hostel corridor at dusk, an arched iron gate half open, a small notice board with blank paper notes pinned on it, a steel water cooler, three bicycles parked along the wall, a string of small warm bulbs, and soft electric-indigo (#5B3DF5) light spilling from a doorway at the back. Photoreal stylised 3D, Pixar-quality fur and fabric, soft warm key light from the front-left, gentle rim light, shallow depth of field so the background is softly blurred, subtle film grain, warm cream and indigo colour palette. Portrait 9:16, Sheru in the lower-middle of the frame with clear empty space in the top third for the sign-in form. No text, no letters, no numbers, no logos, no brand marks anywhere, no other characters.

**Video prompt** (6 seconds, seamless loop; attach the image as the first frame):

> A 6-second seamless loop, portrait 9:16, camera completely still. The lion sits at the hostel gate desk exactly as in the reference image. He looks up from the register, smiles, gives one friendly wave, then taps the register with his pen and settles back into the starting pose so the last frame matches the first. The string of bulbs flickers very gently, the indigo doorway light breathes softly, a few dust motes drift in the warm light. No camera movement, no cuts, no text, no other characters.

**Also make a landscape 16:9 version** for laptops: same image prompt, but replace "Portrait 9:16, Sheru in the lower-middle…" with "Landscape 16:9, Sheru on the right third of the frame, the left half softly blurred corridor with empty space for the sign-in form."

---

## 4. Later: section clips I'll ask for

When a section would look cooler with motion, I'll add a prompt here, for example:
- **The squad together:** all seven on the cream set, walking in from both sides and lining up, Sheru in the middle (for the "Meet the squad" panel).
- **Sheru reactions** for the app (thumbs-up, facepalm, sleeping, cheering), from the reaction list in [02-mascot.md §5](02-mascot.md).

## After generating

- Send me the clips; I blend out the generator's corner mark, drop the audio, cut to the best part and re-encode (scroll clips: every frame a keyframe; loops: small files under ~1 MB). Commands are in [02-mascot.md](02-mascot.md) § Media pipeline.
- Each guide's still replaces their emoji on the squad cards automatically once added to the page (`image` on the card).

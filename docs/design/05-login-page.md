# Login page: Sheru pulls down the curtain

**Status:** Built 2026-12-20 ([ADR 0053](../decisions/0053-login-and-device-accounts.md)). The clips live in `apps/web/public/login/`; the media steps are in section 5.
**Founder's brief:** a login item in the left-side menu. Tap it, the screen goes black, Sheru rises from the bottom and pulls the login page down from the top like a curtain, with smooth animation. The mascot video is the star (attraction first, [ADR 0012](../decisions/0012-attraction-first-design.md)); the sign-in form stays subtle. The login button animates, with a loading bar.

---

## 1. The flow, shot by shot

| # | Time | What you see | How it's made |
|---|---|---|---|
| 1 | 0.0 s | Tap **Login** in the left menu (new item at the bottom, a small 🔑 that glows indigo on hover) | Site menu, CSS |
| 2 | 0.0–0.3 s | The page dims to pure black | CSS fade |
| 3 | 0.3–8 s | **Clip A, the curtain pull:** on black, Sheru rises from the bottom of the frame, reaches up, grabs the indigo rope and pulls a cream curtain all the way down from the top. It ends with him standing in front of the closed curtain, dusting off his paws | Gemini video (prompt 2) |
| 4 | end of A | Smooth switch to **Clip B, the login loop:** same set, Sheru idles, waves and points at the form | Gemini video (prompt 3), blended into A in code |
| 5 | +0.2 s | The sign-in form fades and slides in on the empty side, small and frosted, so Sheru stays the hero | CSS |
| 6 | on tap | **Login button:** a slow shine sweeps across it while idle. On tap it shrinks into a thin bar, a 🦁 paw runs along it as it fills, then it turns green ✓ | CSS, no video |
| 7 | signed in | **Clip C (optional):** Sheru pulls the rope again, the curtain lifts, and the app slides in behind it with "Andar aa ja!" | Gemini video (prompt 4) |

**Kind to students and slow phones**
- **Clip A plays fully only the first time on a device.** After that the curtain just drops in 0.6 s (CSS), and there's always a "Skip ›" button.
- **Phones:** a light 9:16 clip under about 1.5 MB, with a poster image shown first. With Data Saver or a slow connection, no video loads: the still and the CSS curtain only.
- **Reduced motion:** no curtain and no video. The login page appears with Sheru's still.
- **Shapes:** phones use the portrait 9:16 files (Sheru at the bottom, the form over the top third); laptops use the landscape 16:9 files (Sheru on the right, the form on the left). The checklist in section 2 lists every file.

---

## 2. The prompts (paste into Gemini)

**Use the Gemini chat where you already made Sheru.** He's in that chat, so you don't need to attach anything: every prompt below says "Sheru, the same lion from earlier in this chat", and Gemini keeps his look. (In a new chat, attach `apps/web/public/mascots/sheru.webp` once.)

### Checklist: what to generate, and in which shape

Phones get the **portrait 9:16** files. Laptops get the **landscape 16:9** files. In Gemini, choose the shape before you send each prompt, as well as it being written in the prompt.

| # | File | Shape | Needed? |
|---|---|---|---|
| 2P | Clip A, the curtain pull, 8 s | **Portrait 9:16** (phones) | ✅ Needed |
| 2L | Clip A, the curtain pull, 8 s | **Landscape 16:9** (laptops) | ✅ Needed |
| 3P | Clip B, the login loop, 8 s | **Portrait 9:16** (phones) | ✅ Needed |
| 3L | Clip B, the login loop, 8 s | **Landscape 16:9** (laptops) | ✅ Needed |
| 4P | Clip C, after login, 8 s | **Portrait 9:16** (phones) | Optional |
| 4L | Clip C, after login, 8 s | **Landscape 16:9** (laptops) | Optional |
| 1P | Still image of the login set | **Portrait 9:16** (phones) | Optional |
| 1L | Still image of the login set | **Landscape 16:9** (laptops) | Optional |
| 5 | Two reaction stills (facepalm, watch-tap) | **Square 1:1** (small, inside the form) | Optional |

**Every video is 8 seconds**, the length Gemini makes. Don't ask for other lengths or "seamless loop": Gemini refuses those formats. I make clip B loop smoothly in code.

**Minimum to start building: 2P, 2L, 3P, 3L** (four videos). If you skip the stills, I'll take them from clip B. If clip B doesn't start exactly where clip A ends, that's fine: I blend the two clips into each other in code.

---

### Prompt 2P: clip A, the curtain pull · PORTRAIT 9:16 · phones · ✅ needed

> An 8-second single continuous shot, portrait 9:16, camera completely still, no cuts. It starts on pure black. Sheru, the same lion character from earlier in this chat (same look and outfit), rises into view from the bottom edge of the frame, as if climbing up onto a stage: first his mane and amber glasses, then his whole body, with a cheeky grin at the camera. He reaches up high, jumps once, grabs a thick electric-indigo braided rope with a big tassel that hangs from the top of the frame, and pulls it down hand over hand with his whole weight. As he pulls, a heavy soft cream fabric stage curtain (#E9E6E1) with deep vertical folds rolls smoothly down from the top of the frame and covers all of the black behind him, until the entire background is cream curtain. He lands, dusts off his paws, and stands relaxed in the lower half of the frame in front of the closed curtain with one paw on the rope, waving at the viewer; the top third of the frame is calm empty curtain. Warm wooden stage floor appears under his feet as the light comes up. Photoreal stylised 3D, Pixar-quality fur and fabric, the curtain moves with real weight and sway, soft warm stage light that grows from dark to warm as the curtain comes down, gentle rim light, subtle film grain. No text, no logos, no other characters, no camera movement.

### Prompt 2L: clip A, the curtain pull · LANDSCAPE 16:9 · laptops · ✅ needed

> An 8-second single continuous shot, landscape 16:9, camera completely still, no cuts. It starts on pure black. Sheru, the same lion character from earlier in this chat (same look and outfit), rises into view from the bottom edge of the frame on the right side, as if climbing up onto a stage: first his mane and amber glasses, then his whole body, with a cheeky grin at the camera. He reaches up high, jumps once, grabs a thick electric-indigo braided rope with a big tassel that hangs from the top of the frame, and pulls it down hand over hand with his whole weight. As he pulls, a heavy soft cream fabric stage curtain (#E9E6E1) with deep vertical folds rolls smoothly down from the top of the frame across the whole width and covers all of the black, until the entire background is cream curtain. He lands, dusts off his paws, and stands relaxed on the right third of the frame in front of the closed curtain with one paw on the rope, waving at the viewer; the left half of the frame is calm empty curtain. Warm wooden stage floor appears under his feet as the light comes up. Photoreal stylised 3D, Pixar-quality fur and fabric, the curtain moves with real weight and sway, soft warm stage light that grows from dark to warm as the curtain comes down, gentle rim light, subtle film grain. No text, no logos, no other characters, no camera movement.

**If he pulls the curtain up instead of down** (either shape), add: *"the curtain moves DOWNWARD from the top edge of the frame toward the floor"*. **If the black comes back at the end,** add: *"the final 2 seconds are fully lit, with no black visible anywhere"*.

### Prompt 3P: clip B, the login loop (8 s) · PORTRAIT 9:16 · phones · ✅ needed

> An 8-second single continuous shot, portrait 9:16, camera completely still, no cuts. Sheru, the same lion from earlier in this chat (same look and outfit), stands in the lower half of the frame in front of a tall closed cream fabric stage curtain (#E9E6E1) with deep vertical folds, on a warm wooden stage floor, one paw on a thick electric-indigo braided rope with a big tassel. The top third of the frame is calm empty curtain. He breathes and shifts his weight casually, glances UP toward the empty space above him, points up at it with a friendly nod as if saying "login kar le", gives a small wave, then slowly settles back into the same relaxed pose he started in, and holds it calmly for the last two seconds. The curtain sways very gently, the indigo tassel swings slightly, and a few warm dust motes drift in the stage light. Photoreal stylised 3D, Pixar-quality, soft warm key light, gentle rim light, subtle film grain. No text, no logos, no other characters, no camera movement.

### Prompt 3L: clip B, the login loop (8 s) · LANDSCAPE 16:9 · laptops · ✅ needed

> An 8-second single continuous shot, landscape 16:9, camera completely still, no cuts. Sheru, the same lion from earlier in this chat (same look and outfit), stands on the right third of the frame in front of a tall closed cream fabric stage curtain (#E9E6E1) with deep vertical folds, on a warm wooden stage floor, one paw on a thick electric-indigo braided rope with a big tassel. The left half of the frame is calm empty curtain. He breathes and shifts his weight casually, glances toward the empty LEFT side of the frame, points at it with a friendly nod as if saying "login kar le", gives a small wave, then slowly settles back into the same relaxed pose he started in, and holds it calmly for the last two seconds. The curtain sways very gently, the indigo tassel swings slightly, and a few warm dust motes drift in the stage light. Photoreal stylised 3D, Pixar-quality, soft warm key light, gentle rim light, subtle film grain. No text, no logos, no other characters, no camera movement.

### Prompt 4P: clip C, after login (8 s) · PORTRAIT 9:16 · phones · optional

> An 8-second single continuous shot, portrait 9:16, camera completely still, no cuts. Sheru, the same lion from earlier in this chat, stands in the lower half of the frame in front of the closed cream curtain with the indigo rope, gives a big thumbs-up to the viewer, then grabs the indigo rope and yanks it hard: the whole curtain flies smoothly UP and out of the top of the frame, revealing a soft bright warm-white glow behind it that fills the frame. He steps aside with an open-arm "come in" gesture as the glow fills everything. Photoreal stylised 3D, Pixar-quality, warm light, subtle film grain. No text, no logos, no other characters.

### Prompt 4L: clip C, after login (8 s) · LANDSCAPE 16:9 · laptops · optional

> An 8-second single continuous shot, landscape 16:9, camera completely still, no cuts. Sheru, the same lion from earlier in this chat, stands on the right third of the frame in front of the closed cream curtain with the indigo rope, gives a big thumbs-up to the viewer, then grabs the indigo rope and yanks it hard: the whole curtain flies smoothly UP and out of the top of the frame across the full width, revealing a soft bright warm-white glow behind it that fills the frame. He steps aside with an open-arm "come in" gesture as the glow fills everything. Photoreal stylised 3D, Pixar-quality, warm light, subtle film grain. No text, no logos, no other characters.

### Prompt 1P: the login set, still image · PORTRAIT 9:16 · phones · optional

> Sheru, the same lion character from earlier in this chat, exactly the same look and outfit. He stands relaxed and confident in front of a tall, heavy, floor-to-ceiling stage curtain made of soft cream fabric (#E9E6E1) with deep, elegant vertical folds that catch warm light. A thick electric-indigo (#5B3DF5) braided pull-rope with a big tassel hangs beside him; one paw rests on the rope, the other gives a friendly wave toward the viewer, warm welcoming grin. Warm wooden stage floor with a soft shadow under him. Photoreal stylised 3D, Pixar-quality fur and fabric, soft warm key light from the front-left, gentle rim light, a soft indigo glow along the curtain's lower edge, subtle film grain. Portrait 9:16: Sheru standing in the lower half of the frame, the top third of the frame empty curtain (space for a sign-in form). No text, no letters, no numbers, no logos, no brand marks, no other characters.

### Prompt 1L: the login set, still image · LANDSCAPE 16:9 · laptops · optional

> Sheru, the same lion character from earlier in this chat, exactly the same look and outfit. He stands relaxed and confident in front of a tall, heavy, floor-to-ceiling stage curtain made of soft cream fabric (#E9E6E1) with deep, elegant vertical folds that catch warm light. A thick electric-indigo (#5B3DF5) braided pull-rope with a big tassel hangs beside him; one paw rests on the rope, the other gives a friendly wave toward the viewer, warm welcoming grin. Warm wooden stage floor with a soft shadow under him. Photoreal stylised 3D, Pixar-quality fur and fabric, soft warm key light from the front-left, gentle rim light, a soft indigo glow along the curtain's lower edge, subtle film grain. Landscape 16:9: Sheru on the right third of the frame, the left half calm empty curtain (space for a sign-in form). No text, no letters, no numbers, no logos, no brand marks, no other characters.

### Prompt 5: reaction stills · SQUARE 1:1 · inside the form · optional

Both are small pictures shown inside the sign-in form, one shape for phones and laptops. Paste each one separately:

> Sheru, the same lion from earlier in this chat, same look and outfit, waist-up, in front of the cream stage curtain with the indigo rope. He facepalms with one paw, laughing at himself, friendly. Square 1:1, photoreal stylised 3D, Pixar-quality, soft warm light, subtle film grain. No text, no logos, no other characters.

> Sheru, the same lion from earlier in this chat, same look and outfit, waist-up, in front of the cream stage curtain with the indigo rope. He taps his wristwatch and raises an eyebrow, patient and amused, as if waiting for a code. Square 1:1, photoreal stylised 3D, Pixar-quality, soft warm light, subtle film grain. No text, no logos, no other characters.

---

## 3. After you generate

Send me the files. Watermarks are fine: I clean the corner, drop the audio, cut and re-encode them the same way as the homepage clips ([02-mascot.md](02-mascot.md) § Media pipeline). Clip A becomes every-frame-a-keyframe so it can be skipped instantly, and the loops stay small.

## 4. Decided when it was built

- **Sign-in method:** device accounts, now with two checks: a code sent to the email and a password ([ADR 0055](../decisions/0055-email-code-and-password.md)); Google plus email OTP in the cloud at launch ([ADR 0053](../decisions/0053-login-and-device-accounts.md)). The first account takes over the plan already on the phone.
- **The form's steps:** two buttons on top, **🔑 Login | ✨ Sign up** (a sliding pill). Login: email + password → code → in. Sign up: email → code → create password → **Account ban gaya! 🎉** with confetti. A likely email typo is asked about once before any code goes out. Same clips for both: no new video needed; the celebration is in the form.
- **Where the login button lives:** the left-side website menu (the founder's brief), plus the Me page in the app.

## 5. How the clips were prepared (2026-12-20)

| File | From | What was done |
|---|---|---|
| `curtain-p.mp4` / `curtain-l.mp4` | clip A | watermark removed (`delogo`), cut where Sheru's pose matches clip B's first frame plus 1 s of overlap (phones 6.9 s, laptops 8.1 s), a keyframe every second |
| `stage-p.mp4` / `stage-l.mp4` | clip B (prompt 3P/3L) | seamless 9 s loop: the first second fades in over the tail; the phone loop cropped to hide a dark notch at the top |
| `stage-p.webp` / `stage-l.webp` | clip B frame 1 | posters, saved for offline |
| `open-p.mp4` / `open-l.mp4` | clip C (prompt 4P/4L) | watermark removed; loads only after the Login tap |
| `still-p.webp` / `still-l.webp` | prompt 1P/1L | watermark removed; used for Data Saver, 2G and reduced motion |
| `react-watch.webp` / `react-facepalm.webp` | prompt 5 | 360×360 crops for the badges |

All videos: no audio, H.264 high, `+faststart`, CRF 27–28.

**Pace (founder, 2026-12-20: "cut it by a second or two, smooth but not slow").** Set in code, at the top of `login-stage.tsx`, so it's easy to tune without re-encoding:

| Part | Before | Now | How |
|---|---|---|---|
| Curtain pull to form (laptop / phone) | ~8.5 s / ~7.3 s | ~6.6 s / ~5.6 s | skip clip A's first 0.5 s (near-black), play it at 1.2×; the blend starts at the matched pose and lasts ~0.83 s |
| Login tap to questions | ~10.7 s | 7.7 s (measured) | paw bar 1.25 s, tick 0.65 s, clip C at 1.25× leaving at 6.3 s of the clip, 0.6 s fade |

**The light, about a second (founder, 2026-12-20).** Clip C's warm light bursts in at 3.25 s (laptop) / 4.9 s (phone). The page now leaves at 4.0 s / 5.6 s of the clip and fades for 0.45 s, so the light is on screen for about 1 s (measured 1.0 s).

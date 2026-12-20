# 0036: Sheru is a lion

**Status:** Accepted
**Date:** 2026-12-19
**Supersedes:** the look in [0009](0009-mascot-sheru.md) (Indie dog). The name, role and accent colour stay.

## Context

The founder generated Sheru's 3D character and two short clips themselves, in Gemini: an original lion ("Sheru" means little lion) in a cream varsity jacket with charcoal leather sleeves and a paw patch, white tee, khaki cargo pants, amber tinted glasses and cream-and-tan high-top sneakers, on a warm cream studio background. One clip is a portrait front walk that turns into a wink, a wave and a profile walk; the other is a landscape side walk ending in a close-up wave.

## Decision

- **Sheru is a lion.** Registry: `animal: 'Lion'`, emoji 🦁 (was 🐕). The squad (ADR 0010) is unchanged.
- **Media in `apps/web/public/mascots/`:**
  - `sheru-orbit.mp4`: the portrait clip, every frame a keyframe, for scroll scrubbing on desktop (4.4 MB).
  - `sheru-walk-sm.mp4`: the same clip at 540 px, normal compression, looping on phones (0.7 MB).
  - `sheru-poster.webp`: first frame, shown before the video and with reduced motion.
  - `sheru-wave.mp4`: the close-up wave from the landscape clip, square, looping in the "Ask Sheru" section (0.1 MB).
  - `sheru.webp`: the character still with a transparent background (squad card, later the app).
- **Clean-up:** the Gemini sparkle mark in a plain-background corner was blended out (ffmpeg `delogo`), audio dropped. Google's invisible SynthID mark stays in the frames, so the clips can still be identified as AI-made.
- **Better clips later:** a true 360° camera orbit and one character per squad member, all in the same style. Ready-to-paste prompts are in [docs/design/04-character-prompts.md](../design/04-character-prompts.md).

## Options considered

| Option | Why not |
|---|---|
| Keep the Indie dog and wait for dog renders | The founder made and chose the lion; it fits the name and looks great on the bone background. |
| Wait for a true orbit clip before shipping the hero | The portrait clip already scrubs well (walk up, wink and wave for panel 01, turn and walk for panel 02); replacing the file later needs no code change. |

## Consequences

- Docs and copy that said "Indie dog" now describe a lion; the app shows 🦁 for Sheru wherever it used 🐕.
- The emoji stand-ins for the other guides stay until their characters are generated.

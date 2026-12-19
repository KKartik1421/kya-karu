# Home page

**Status:** Prototype v0.1 · **Last updated:** 2026-12-19 · **Prototype:** `design/prototypes/home/index.html` (preview config `home-prototype`, port 5175)

The public home page (landing page). Built mobile-first in the approved visual direction ([ADR 0008](../decisions/0008-visual-direction.md)) with the mascot squad ([ADR 0010](../decisions/0010-mascot-squad.md)). It's a static prototype for design review; it moves into `apps/web` when the monorepo is scaffolded.

## Sections (top to bottom)

| # | Section | Content |
|---|---|---|
| 0 | **Nav** | "KYA KARU?" logo · "Ask Sheru" pill |
| 1 | **Hero** | Rotating "aaj ka sawaal" ticker (real student dilemmas) → giant **KYA KARU?** wordmark → **"College में हूँ, अब क्या करूँ?"** → subline "Don't know what to do? Ask Sheru." → CTA pills → **Sheru** (primary mascot) with a speech bubble showing a real answer |
| 2 | **Dilemma marquee** | Ink strip with Hinglish questions scrolling sideways |
| 3 | **01 / What's inside: the squad** | "One app. A whole squad." One card per feature with its guide mascot, a one-line promise and a phase badge (First up / Coming soon). Swipeable on phones, grid on desktop |
| 4 | **02 / Phase 1 spotlight** | "Aaj class jaun ya nahi?" Feature bullets plus a phone mock of the Today screen: big 78% stat, safe-bunk count, Go / Your call / Skip per class, Bunty's nudge |
| 5 | **03 / The idea** | Why we're building this, and three promises (real numbers not gyaan; your data stays yours; works on any phone) |
| 6 | **04 / The vision** | "Survive college. Build your future from it." Roadmap rail from Phase 1 to Version 2 |
| 7 | **Final CTA** | Indigo band: "College में हूँ, अब क्या करूँ?" → "Ask Sheru." |
| 8 | **Footer** | Giant outlined wordmark with Sheru asleep on it, link columns (Squad, Product, About, Say hi), sign-off line, legal row |

## Mascot images

Every mascot appears in a **slot** that shows a styled placeholder (emoji on the bone studio backdrop) until a real render exists. Drop generated files into `design/prototypes/home/assets/mascots/` with these names and they replace the placeholders automatically:

`sheru-hello.webp`, `sheru-sleeping.webp`, `bunty.webp`, `gilli.webp`, `mausi.webp`, `gajju.webp`, `cheeku.webp`, `kachhu.webp`

## Fonts and tokens
- **Archivo** (variable weight + width) for everything Latin; **Mukta** for Devanagari lines.
- Colours: bone `#E9E6E1`, ink `#0B0B0B`, mute `#77736D`, **indigo `#5B3DF5`**; status red `#E5484D`, amber `#F5A524`, green `#30A46C` (attendance only).
- These become the start of the mobile style guide.

## Placeholders to replace before launch
- Social links (Instagram, WhatsApp channel, email) are `#`.
- "Coming soon to your phone" has no sign-up yet (no data is collected).
- Privacy policy and terms pages don't exist yet.

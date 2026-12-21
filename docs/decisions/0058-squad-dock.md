# 0058 — The squad dock: every guide's face in the side menu

**Status:** Accepted
**Date:** 2026-12-21
**Deciders:** Founder (idea: put every mascot in the side menu so students pick who to jump into), Claude (design and build)

## Context

The website's side menu (the floating rail at the middle of the left edge, ADR 0035) only jumped between homepage sections. The founder asked what it should hold, and suggested every mascot's profile picture, so a student can pick which guide to jump into. The rail is already tall (menu button, nine section dots, Login, Open the app) and must still fit a 768 px laptop screen. Only Sheru and Bunty have rendered art so far.

## Options considered

### A — Replace the section dots with the mascots
- Pros: simple.
- Cons: loses the homepage map, which is still useful on a long page.

### B — Add seven round pictures under the dots
- Pros: everything visible.
- Cons: about 300 px taller; the rail no longer fits laptop screens.

### C — A compact stack that fans out into a dock (chosen)
- Three overlapping faces and a "+4" chip in the rail (85 px). Hover, tap or keyboard focus fans the whole squad out to the right, like a dock: faces lift and grow on hover, a live guide shows a green dot, and a peek card above plays its clip (or shows its emoji) with its role and status.
- Pros: fits, keeps the map, feels like a toy (ADR 0012).
- Cons: one more hover layer; on phones it lives in the full-screen menu instead.

## Decision

- **Website rail:** the squad dock under the section dots. Sheru → Ask Sheru; a live guide → straight into its part of the app (Bunty → Attendance); a coming guide → its about page (`/guides/<id>`). Built from the feature registry (`squadDock()`), so a new guide appears, and lights up when it goes live, with no menu change (ADR 0011).
- **Phone full-screen menu:** the same faces in a row under "Open KYA KARU", with the same links; the menu now scrolls on short screens.
- **App side menu:** each squad row shows the guide's round face (green dot when live) instead of a plain emoji; the "Confused? Ask Sheru" card shows Sheru's face.
- **One picture component:** `GuideAvatar` crops the face from the guide's art using `GUIDE_MEDIA[id].face` (background size and position), or shows the emoji on a disc of the guide's colour when there's no art yet.

## Consequences

- When a guide's art is generated, adding one `face` crop line in `lib/mascots.ts` puts their face in every menu.
- Gilli, Gajju, Cheeku, Mausi and Kachhu show emoji discs until their art exists.
- After login the student still lands where they did; once a second guide is live, Home and the dock are where they choose who to talk to.

## Later change (2026-12-21, founder review)

The stack of three overlapping faces in the rail looked messy; it is now one round Sheru face with a count badge, the same size as the rail's other round buttons. The dock that fans out is unchanged.

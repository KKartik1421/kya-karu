# 0009 — Mascot: Sheru, the Indie campus dog; brand accent electric indigo

**Status:** Accepted (look superseded by [ADR 0036](0036-sheru-is-a-lion.md): Sheru is now a lion)
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

The visual direction ([ADR 0008](0008-visual-direction.md)) calls for an original 3D mascot that becomes the face of the app and its assistant. Three concepts were proposed in [`docs/design/02-mascot.md`](../design/02-mascot.md): an Indie campus dog, an Indian palm squirrel and a campus cat. The mascot's accent colour doubles as the app's brand accent.

## Options considered

### Concept
- **Indie campus dog** (chosen): every Indian hostel has one; loyal and friendly, so it reads as a friend who knows your timetable; can both chill with you and push you to class.
- Palm squirrel: iconic and clever, but reads as a helper rather than a friend; harder to dress and animate.
- Campus cat: strong meme appeal, but aloof, so it's a poor fit for "go to class today".

### Name
- **Sheru** (chosen): classic Indian dog name ("little lion"); instantly familiar, easy in any language.
- Tiffin, Bunty: considered.

### Accent colour
- **Electric indigo `#5B3DF5`** (chosen): distinct from the red / amber / green attendance status colours.
- Hot orange `#FF5A1F` (from design exploration 01): sits between red and amber, so status meanings could blur.

## Decision

The mascot is **Sheru, an original Indie campus dog** in hosteler streetwear (grey hoodie with "KK" patch, college ID lanyard, earphones, backpack, cargo trousers, sneakers). The **brand accent is electric indigo `#5B3DF5`**, used on Sheru's patch, lanyard and laces and as the app's primary accent.

## Consequences

- All prompts in the mascot doc use indigo; generation can start with the master still.
- The style guide uses indigo as the brand accent and reserves red / amber / green for attendance status only.
- Sheru's voice (Hinglish, chill-senior, honest with numbers) guides the attendance assistant's system prompt.
- The originality checklist in the mascot doc must pass before the master still is approved.

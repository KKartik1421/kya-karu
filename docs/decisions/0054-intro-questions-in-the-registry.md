# 0054 — After login, Sheru and the squad get to know the student

**Status:** Accepted
**Date:** 2026-12-20
**Builds on:** [ADR 0011](0011-pluggable-feature-modules.md) (feature registry)

## Context

The founder: after login, ask "what should Sheru call you" and everything the other guides need: the money planner needs to know if the student is a gym rat (protein, eggs), the study planner whether they're preparing for GATE, and so on. Most guides aren't built yet, but asking once now means they start knowing the student.

## Decision

- **Each guide declares its own questions in the feature registry** (`Feature.intro`, plus a one-line `introHello`). Sheru's (name, language) live in `SHERU_INTRO` in `packages/core/src/intro.ts`. A new guide gets its questions into the flow just by adding them to its registry entry: nothing in the flow is hard-coded.
- **Question kinds:** short text, pick one, pick many; a question can depend on an earlier answer (`showIf`: the protein question shows only after "gym: yes").
- **What's asked now** (all optional, a few taps each):
  - Sheru: name, Hinglish or English.
  - Bunty: home town, train or bus.
  - Gilli: monthly money, where it goes, gym, protein sources.
  - Gajju: exams being prepared for (GATE, CAT, UPSC, abroad, govt jobs, placements), hours a day, best time.
  - Cheeku: what they're chasing (internships, jobs, hackathons, competitions, exams, open source, research, startup), skills to build, dream company or role.
  - Mausi: diet, where they eat, foods to avoid.
  - Kachhu: how to check in, bedtime.
- **The flow (`/welcome`):** one guide at a time in their colour, typing their hello ("Arre Riya! Main Gilli hoon…"; guides not yet live add "Phase N se live, par yeh sab abhi se yaad rahega"), with a squad progress row, Back, Skip and a confetti finish. **Me → Mere answers** reopens it to change anything.
- **One home for each answer.** Answers are stored per guide in `AppData.profile.answers`; the two that already had a home elsewhere write there instead: language → Bunty's settings (`bunty.lang`), train/bus → the ticket plan (`travel.mode`). Home shows "Hi {name} 👋".

## Options considered

- **Ask each guide's questions when that guide goes live.** Rejected: the founder asked for it now, and one welcome is less nagging than six.
- **A long single form.** Rejected: attraction first: one guide at a time, in their own voice, feels like meeting the squad.
- **Questions in the web app's code.** Rejected: it would hard-code the squad list (ADR 0011).

## Consequences

- When a guide is built, it reads its answers from `profile.answers[<id>]` and can ask the rest itself.
- Answers stay on the device with the account (ADR 0053).

# 0037 — Gajju's feature becomes "Help me study"

**Status:** Accepted
**Date:** 2026-12-20
**Deciders:** Founder (scope), Claude (naming of the bullets, registry changes)

## Context

ADR 0010 gave Gajju 🐘 "Study resources": notes, PYQs and lectures. While reviewing the website the founder wanted study help to go further: planned study hours and a focus mode. The question was whether that needs a new guide or fits an existing one.

## Options considered

1. **A new guide for study and focus** (for example an owl). More characters to generate and explain; splits "studying" across two guides, so a student wouldn't know whom to ask.
2. **Grow Gajju's feature into "Help me study"** *(chosen)*. One guide for everything about studying: finding material, planning hours, and staying focused.

## Decision

Gajju's feature is renamed **Help me study** (registry id `study`, route `/study`, Phase 3). It covers:

- notes, PYQs and lectures matched to the syllabus,
- planned study hours that work back from exam dates (it can use Bunty's exam predictor),
- focus mode: a timer, no distractions, streaks,
- assignment and lab deadline reminders.

The registry also gains a `pitch` field per feature, a short verb phrase after the guide's name ("Gajju plans your study hours and runs focus mode"), which the website hero uses to list the whole squad.

## Consequences

- No new mascot: the squad in ADR 0010 is unchanged. Only Gajju's scope row in that ADR is superseded.
- The "Resource agent" in the vision becomes Gajju's study agent; its agent doc, when written, covers resources, study plans and focus mode.
- Focus mode will need its own design (timer screen, what "no distractions" can and can't do in a web app). That is decided in Phase 3.

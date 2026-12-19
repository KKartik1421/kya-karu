# 0010 — Mascot squad: Sheru leads, each feature has its own guide

**Status:** Accepted (concept: founder's idea; cast approved by the founder 2026-12-19)
**Date:** 2026-12-19
**Deciders:** Project founder (concept and cast approval); Claude (proposed cast)
**Extends:** [ADR 0009](0009-mascot-sheru.md) (Sheru and electric indigo unchanged)

## Context

ADR 0009 chose a single mascot, Sheru. The founder then proposed a richer idea: **each feature gets its own mascot as a guide**, with a **primary mascot** on the home page hero ("College में हूँ, अब क्या करूँ? Ask Sheru").

This also fits the agent architecture ([ADR 0004](0004-agent-architecture.md)): one orchestrator plus specialist agents. Each mascot becomes the **face and voice of one agent**.

## Options considered

### Option A — One mascot everywhere
- Pros: one character to design and keep consistent; cheaper.
- Cons: less to discover; every feature looks the same.

### Option B — A squad: one primary + one guide per feature (chosen)
- Pros: each feature has its own personality and is instantly recognisable; collectable, shareable, meme-able; maps 1:1 onto our agents; new features launch with a new character, which is a marketing moment.
- Cons: more characters to design and keep visually consistent; risk of feeling cluttered.

## Decision

- **Sheru (Indie campus dog) is the primary mascot**: home page hero, app home, and the "Kya Karu?" assistant that routes questions to the right guide.
- **Each feature has its own guide**, all from Indian campus life, all in the same style: photoreal 3D, the same bone studio, the same grey "KK" hoodie uniform with indigo details, plus one signature prop each.
- To keep it from feeling cluttered: on any screen **only one guide appears** (the one for that feature); Sheru appears only on home and in cross-feature answers.

### Cast (approved)

| Feature | Guide | Why this animal | Signature prop | Phase |
|---|---|---|---|---|
| **Primary / "Kya Karu?" assistant** | **Sheru**, Indie dog | Every hostel's loyal friend | College ID lanyard | All |
| **Attendance & classes** | **Bunty**, rooster | The morning-class alarm: knows when to wake you and when you can sleep in (and "Bunty" echoes *bunk*) | Alarm clock | 1 |
| **Money** | **Gilli**, palm squirrel | Saves, stashes, counts every nut | Coin pouch | 2 |
| **Food** | **Mausi**, campus cat ("billi mausi") | Knows every mess, dhaba and cheap good meal | Tiffin box | 4 |
| **Study resources** | **Gajju**, elephant | An elephant never forgets: remembers every note and PYQ | Stack of notebooks | 3 |
| **Opportunities & career** | **Cheeku**, black kite (cheel) | Spots opportunities from high above | Binoculars | 3 |
| **Wellbeing** | **Kachhu**, turtle | Slow down, breathe, it's okay | Small cushion | 4 |

## Consequences

- Phase 1 needs **two** characters generated: Sheru and Bunty. The others are drawn when their phase starts.
- Each agent's doc in `docs/agents/` records its mascot, voice and sample lines.
- The mascot doc gets a "Squad" section with per-character briefs; the master-still prompt is reused with the animal and prop swapped.
- Status colours (red / amber / green) remain reserved for attendance states; guides don't get their own accent colours, so the brand stays indigo.

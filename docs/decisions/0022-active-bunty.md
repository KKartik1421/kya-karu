# 0022 — Active Bunty: watches, pops up, and can be quietened

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

The founder: "Bunty is active all the time. He's monitoring. If someone selects skip, Bunty pops up a notification on the side: I think तुझे जाना चाहिए, and in English as well. The user can choose to stop Bunty or have him respond only when asked." Also: "First we train Bunty and then we make him active… if you think it should be developed now, develop it."

## Options considered

### Option A — Wait for the LLM-based attendance agent
- Pros: one system.
- Cons: nothing for the founder to try now; every pop-up would cost an API call and add delay on hostel Wi-Fi.

### Option B — Rule-based reactions now, LLM chat later (chosen)
- Pros: instant, free, works offline; the numbers are already computed in tested core code, so the rules only pick the words. The later chat agent reuses the same reaction codes.
- Cons: fixed phrases; less variety than an LLM.

## Decision

1. **Core** (`packages/core/src/attendance/reaction.ts`, tested) works out what a mark or planned skip does: below college, below own target, must-go, uses emergency bunks, fine, back above a line, or a lenient professor's subject (ADR 0024).
2. **The app** turns those into Bunty's lines in **Hinglish** (default, with the Devanagari punchline "तुझे जाना चाहिए") or **English** (`apps/web/lib/bunty.ts`).
3. **Pop-ups** slide in at the side (bottom-right on desktop, top on phones), with **Undo** or **"Okay, I'll go"** on warnings, and close themselves after 7–12 s.
4. **Three modes** in Bunty settings: **Always watching** (default; pop-ups on his own), **Only when I ask** (silent until the student taps Bunty), **Paused** (no pop-ups, no Bunty button).
5. A floating **Ask Bunty** button on attendance screens gives today's brief on demand.

## Consequences

- Bunty never calculates; he reads core's results. The LLM chat agent (Phase 1 §4.8) will use the same reaction codes so both voices agree.
- Pop-ups trigger on: marking a class Bunked or Went, "Bunked all", and switching a class to Skip in "Plan the day".
- Agent doc: [docs/agents/bunty.md](../agents/bunty.md).

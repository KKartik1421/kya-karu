# 0047 — You vs Bunty: paired bars per week or month

**Status:** Accepted
**Date:** 2026-12-20

## Context

The founder asked for "my part, Bunty's bar", by week and by month as well: one bar for what they did next to one for what Bunty suggested.

## Decision

- The Week by week chart becomes **You vs Bunty**, with a **Week / Month** switch.
- Each period gets two bars side by side:
  - **You:** share of marked classes you attended (indigo; red when below the college minimum).
  - **Bunty:** share of classes he'd have you go to. For classes already marked, it uses his call saved at marking time (can skip = skip, your call or must go = go; ADR 0042). For classes still ahead, it uses his semester plan (ADR 0043), drawn dashed and pale as "Bunty's plan ahead".
- Hovering a pair shows both, with counts ("you · 6/8", "Bunty · go 5/8").
- Bunty's semester plan moved to `lib/bunty-plan.ts` (`useBuntyPlan`) so Today's workspace and the graph use the same plan. `youVsBunty` builds the periods.

## Rejected

- **Rebuilding Bunty's past calls from scratch.** His suggestion depended on the numbers on that day; replaying the whole semester would be slow and could disagree with what he actually said. Saved calls are the truth.
- **One combined bar with a marker for Bunty.** Two bars are easier to compare at a glance.

## Consequences

Weeks marked before suggestions were saved (and the sample data) show only your bar; Bunty's bar fills in for every class marked from now on.

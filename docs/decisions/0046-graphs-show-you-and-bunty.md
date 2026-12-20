# 0046 — Graphs lead with where you are and Bunty's suggestion

**Status:** Accepted
**Date:** 2026-12-20

## Context

After ADR 0045 the founder asked to drop the 75% and target lines from Week by week too, and said: "What matters is my current situation and Bunty's suggestion."

## Decision

- **Week by week:** the minimum and target lines are removed. Bars show your weekly rate (red when below the college minimum, labelled "Below 75%"); dashed bars for the weeks ahead show Bunty's plan, now in Bunty's orange.
- **Attendance over time** opens with **You + Bunty's plan** only. At this pace and Every class stay as chips to switch on; a student's own choice is still remembered.
- **Every subject:** the red minimum tick and black target tick are replaced by one orange tick, "where Bunty wants you". The bar is where you are.
- Bunty's plan is the same orange (`#f0601f`) on all three charts.

## Rejected

- **Removing the red "below minimum" bars as well.** They show your situation at a glance and need no extra line.
- **Removing At this pace and Every class entirely.** Kept as optional extras, as ADR 0045 allows.

## Consequences

The college minimum now appears on the graph only as the red colour of weeks below it, and in the stats, Bunty's note and warnings.

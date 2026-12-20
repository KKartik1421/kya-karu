# 0045 — Attendance over time: four lines you can switch on and off

**Status:** Accepted
**Date:** 2026-12-20

## Context

The Attendance over time chart drew up to seven lines: you, the college minimum, the target, at this pace, go to every class, and an ideal pace to the target. The founder found it hard to read and pointed out that the target line and the ideal pace say the same thing, because Bunty plans from the target. They asked for at most four lines, no college-minimum line, and a way to pick which lines show (for example just "You" and Bunty's suggestion).

## Decision

The chart has four lines, each with an on/off chip above it:

| Line | Look | Meaning |
|---|---|---|
| **You** | solid indigo, shaded below | your real attendance up to today |
| **Bunty's plan → T%** | dashed, Bunty's orange | the pace from today that lands on your target; if the target is out of reach, it's "go to all" and ends at the best possible |
| **At this pace** | dotted indigo | where you end if you keep attending like now |
| **Every class** | faint dotted ink | the best you can still reach |

- The college-minimum line and the flat target line are removed from this chart (the target lives in Bunty's plan's label). The minimum is still in the stats, Bunty's note and the warnings.
- If skipping everything still keeps you at or above target, Bunty's plan ends at that skip-everything %, not the target.
- At least one line stays on (its chip is locked). The choice is remembered on the device (`kyakaru:graph-lines`). Past semesters and the 30-day range only have "You".
- End-of-line % labels are pushed apart so they never overlap, with a light outline so lines behind don't cut through them.

## Rejected

- **Keeping the minimum line.** The founder asked to drop it; it's already in the numbers above the chart.
- **A separate target line next to Bunty's plan.** Same information twice.
- **A dropdown for lines.** Chips show the state at a glance and double as the legend.

## Consequences

The Week by week chart still shows its minimum and target markers; it was not part of this request.

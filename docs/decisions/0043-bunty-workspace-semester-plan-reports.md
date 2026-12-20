# 0043 — Bunty's workspace, a whole-semester plan, and semester reports

**Status:** Accepted
**Date:** 2026-12-20

## Context

After trying ADR 0042 the founder asked for:

- the extra-class form to fit on a phone (its "Rehne de" button spilled out of the box) and to cover things that aren't a class, like a workshop that gave attendance;
- a **Save** button on the attendance sheet, and a **Semester** view on it;
- the sheet not cut off on half-width screens, with sideways scrolling;
- a plan for the **whole semester**, not only the week, plus a month view, all updating in real time, and the overall %, total bunks and classes attended on Bunty's card;
- the plan card collapsed by default as a "cool horizontal button" that zooms open into **Bunty's workspace** (plan, numbers, graph), with Today's class list keeping only today's suggestions;
- Bunty's card in a blend of his own colour instead of plain black;
- on the semester graph, **remove Year** and make **All sems** a report where any semester can be picked and its numbers and attendance sheet viewed;
- a visible Save on the custom-target slider.

## Decision

1. **One plan, three views.** `recommendDays` now plans from today to the last teaching day. Week, Month and Semester are slices of that one plan, so they always agree, and every mark recomputes it.
2. **Bunks are spread evenly** (`spread`, on by default). The plain chain skipped every skippable class at once, which front-loads all bunks into the first week and leaves nothing later. Now a subject's k-th remaining class can be skipped only once `floor(bunks × k / classes left)` allows it, where `bunks` is safe bunks minus the emergency reserve. The old behaviour stays available as `spread: false`.
3. **Bunty's workspace.** On Today the plan is a single button ("Bunty ka workspace · Plan · numbers · graph", with this week's go/bunk count and a shine). Tapping it grows the card open (grid rows 0fr → 1fr) and zooms the content in. Inside: the headline, the four totals (overall %, went/held, bunked, bunks left), Week/Month/Semester tabs (days in Week; weeks with a go/bunk bar in Month and Semester, each opening that week), the per-subject numbers, and links to the graph and leave planner.
4. **Guide colours on app surfaces.** `guideSurface(id)` in `lib/mascots.ts` blends ink toward the guide's colour (`GUIDE_COLORS`) with a corner glow, and sets `--guide` for shadows. Bunty's cards (setup prompt, workspace, plan the day, Bunty settings) use it. New guides get theirs from the same map.
5. **Attendance sheet:** a **Sem** view (one column per week, each cell that week's went/held), a **Save** button that downloads the sheet as a CSV spreadsheet (opens in Excel or Google Sheets), a visible scrollbar and mouse drag for sideways scrolling, and the sticky subject column covering its padding so nothing peeks out behind it.
6. **Semester report.** Year is removed from the graph's range tabs (old `?range=year` links open the report). All sems shows the existing journey charts plus a report: pick any semester, then see overall %, went, bunked (with leave and no-class counts), minimum cleared or not, each subject's went/held/bunked/%, and its attendance sheet in Sem view. Semesters typed in as totals say there's no day-by-day sheet.
7. **Extra form:** an optional type (Extra class, Workshop, Seminar, Test, Other) saved as `ExtraClass.label` and shown as the class badge; the subject stays required. Buttons are in a fixed two-column grid so they always fit.
8. **Custom target** is a draft until **Save**; the button turns indigo when there's a change and green "✓ Saved" after.

## Rejected

- **A separate Bunty page for the workspace.** The founder wanted it to open in place on Today; a page would add a navigation step.
- **Full orange cards.** The founder said full colour would look odd; a blend keeps the ink language of ADR 0008.
- **Greedy "bunk as soon as you can" for the semester plan.** It gives one week of bunks and then nothing, which makes the Month and Semester views useless.
- **Saving the sheet as an image or PDF.** A spreadsheet is lighter, works offline and can be edited; a PDF export can come later if wanted.
- **Keeping Year alongside All sems.** The founder found it redundant with a semester picker.

## Consequences

- Week counts shown before this change can differ from now, because bunks are spread over the semester instead of taken up front.
- The workspace starts closed every visit (not remembered), so Today stays short.
- Guide colours, until now website-only, are used in the app too; `GUIDE_COLORS` remains the single source.

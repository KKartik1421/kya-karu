# 0044 — Pick a week inside Bunty's workspace

**Status:** Accepted
**Date:** 2026-12-20

## Context

In Bunty's workspace (ADR 0043), Month and Semester showed each week as a go/bunk bar, and tapping one jumped to that day on Today. The founder wanted to stay inside the workspace: in **Month**, pick Week 1, Week 2…; in **Semester**, pick a month first, then a week, and see Bunty's suggestion for each day.

## Decision

- **Month:** chips for this month's weeks (Week 1, 2…, with dates and "go N · bunk N · 🔴N"). The picked week's days are listed with Bunty's call on every class, the same rows as the Week tab.
- **Semester:** a row of month chips (Dec '26, Jan '27…), in the guide's colour when picked, then that month's week chips, then the days.
- Weeks are numbered within their month and only include days in that month. The first week is picked by default; changing tab or month resets the choice. Tapping a day still opens it on Today.

## Rejected

- **Keeping the bars and jumping to Today.** It left the workspace and showed one day at a time, not the week's plan.
- **One long list of every day in the semester.** Too long to scan on a phone.

## Consequences

Nothing new is computed: the pickers slice the one semester plan from ADR 0043, so every view agrees and updates on each mark.

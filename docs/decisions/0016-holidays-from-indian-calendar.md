# 0016 — Holiday data from a popular Indian calendar, all religions

**Status:** Accepted (supersedes the data-source part of [ADR 0014](0014-india-holiday-calendar.md))
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

ADR 0014 built in only the central government's 17 gazetted holidays, taken from the DoPT order. The founder pointed out that Indian students need **every major holiday across all religions**, and that popular Indian calendar sites already list them, so a single good Indian calendar is the right source rather than many government or world calendars.

## Options considered

- **Keep the DoPT gazetted list only:** official, but misses festivals many colleges close for (Pongal, Onam, Chhath, Ganesh Chaturthi, Baisakhi, Easter…).
- **World holiday calendars / libraries:** not built around Indian festivals; lunar dates often wrong.
- **One popular Indian calendar (drikpanchang), spot-checked against one other (chosen):** covers all religions with proper lunar dates; one source keeps the yearly update simple.

## Decision

- Each year's list comes from **drikpanchang.com's Indian calendar**, spot-checked against timeanddate.com only to catch typos. Where they disagree, drikpanchang wins and the difference is noted in the data file.
- Each entry has a **religion** and a **type**: `gazetted` (on by default: the 17 main holidays), `restricted` (major festival; a suggestion the student ticks if their college closes) or `observance` (suggestion, off by default).
- Islamic-calendar dates are marked as able to shift with moon sighting.
- The student can switch any built-in holiday on or off; the college calendar and manual entries still override everything (ADR 0014's layering stands).

## Consequences

- 2027 has 47 entries across National, Hindu, Muslim, Christian, Sikh, Jain, Buddhist, Parsi and regional festivals.
- Known differences recorded in the file: Holi (22 Mar per the Indian calendars; the DoPT list reportedly says 23 Mar), Makar Sankranti, Muharram, Parsi New Year.
- Dhanteras and Hanuman Jayanti weren't listed by either site for 2027 and are left out until a source has them.

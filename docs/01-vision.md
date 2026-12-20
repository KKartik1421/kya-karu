# Vision — KYA KARU

> *"Kya karu?"* — "What should I do?" — is the question every hosteler asks a dozen times a day.
> KYA KARU is the companion that answers it.

**Status:** Draft v0.1 · **Last updated:** 2026-12-19

---

## 1. The problem

A student who moves away from home into a hostel suddenly runs their own life, often for the first time. No one at home is tracking their money, food, health, classes or future. Every day brings small dilemmas that pile up:

| Dilemma | What the student actually asks |
|---|---|
| Attendance | "Should I go to class today? What's my attendance? What will it be if I skip?" |
| Money | "Where did my money go? Will it last till the end of the month?" |
| Food & health | "What should I eat? The mess food is bad, and I'm skipping meals." |
| Resources | "Where are the notes, PYQs, good lectures for this subject?" |
| Future | "What are my options? Which internships, skills, exams should I go for?" |
| Everything else | Laundry, roommates, going home, documents, feeling homesick… |

Today these answers are scattered across WhatsApp groups, seniors, Excel sheets, random apps, and guesswork.

## 2. The idea

**One companion for surviving college life and building a future from it.**

KYA KARU is an AI-first app for students living away from home. It knows the student's context (timetable, attendance, budget, goals) and uses a set of specialised AI agents to give *specific, actionable* answers, not generic advice.

## 3. Who it's for

- **Primary:** undergraduate students living in college hostels or PGs, away from home.
- **Secondary:** postgraduate students, students in rented flats, first-years before they arrive on campus.
- **Starting market (proposed):** Indian colleges, where the 75% attendance rule, mess food, monthly allowances, UPI payments and hostel life are near-universal. *(To be confirmed — see open questions.)*

## 4. Feature pillars

The pillars from the original idea, with additions (marked ➕) proposed during the first planning session.

### 4.1 Attendance & academics
- Attendance tracker per subject.
- **"Can I bunk today?" calculator:** shows what attendance becomes if you skip or attend, and how many classes you can safely miss against the required % (e.g. 75%).
- ➕ Timetable import from a photo or PDF.
- ➕ Assignment, lab and exam deadline tracker with reminders.
- ➕ Exam prep planner that works backwards from exam dates.

### 4.2 Money
- Expense tracking and a monthly budget built around the allowance.
- ➕ Auto-capture of spends from UPI / bank SMS (opt-in). *Needs a native app; deferred by [ADR 0002](decisions/0002-platform-pwa-first.md).*
- ➕ **Split bills with roommates and friends** (food orders, trips, shared purchases): a very hostel-specific need.
- ➕ "Will my money last?" forecast for the rest of the month.
- ➕ Scholarships and fee-deadline reminders.

### 4.3 Food & health
- Diet guidance that works with a mess menu and a student budget.
- ➕ Mess menu logging and "what to add to make this meal balanced".
- ➕ Room-cooking recipes with only a kettle / induction.
- ➕ Sleep, water and activity nudges.

### 4.4 Help me study (was "Resources", ADR 0037)
- AI agent that finds notes, previous-year papers, videos and courses per subject and syllabus.
- Planned study hours that work back from exam dates.
- Focus mode: a study timer, no distractions, streaks.
- ➕ Campus-shared resource library (students and seniors upload; community-rated).

### 4.5 Future & opportunities
- AI agents that find internships, jobs, hackathons, competitions, scholarships and fellowships matched to the student's profile.
- ➕ Skill roadmaps (e.g. "become a backend developer by final year") with weekly goals.
- ➕ Resume builder that stays updated as the student completes things.
- ➕ Higher-studies and competitive-exam guidance (GATE, CAT, GRE, UPSC, etc.).

### 4.6 Hostel life ➕
- Laundry and room-chore reminders; roommate agreements.
- Local area guide: nearest pharmacy, cheap food, stationery, repair shops.
- Trip-home planner: holiday calendar + train/bus booking reminders.
- Document vault: ID cards, fee receipts, certificates.

### 4.7 Wellbeing ➕
- Mood check-ins, homesickness and stress support.
- Clear routing to real help (campus counsellor, helplines) when it matters: the app supports, it does not replace professionals.

### 4.8 The "Kya Karu?" assistant ➕
- One chat entry point. The student just asks *"kya karu?"* and the assistant pulls from every pillar: "You have 78% in DBMS so skip is OK, but your OS lab is due tomorrow and you've spent 80% of your budget, so eat in the mess tonight."
- A **daily brief** each morning: today's classes, safe-to-skip status, deadlines, budget left, one opportunity worth applying to.

## 5. The AI agent layer (initial concept)

| Agent | Job |
|---|---|
| **Orchestrator ("Kya Karu")** | Understands the question, routes to the right agents, merges answers into one recommendation. |
| Attendance agent | Calculates attendance state and skip/attend outcomes. |
| Finance agent | Categorises spends, forecasts budget, handles splits. |
| Nutrition agent | Suggests meals and fixes around mess menus and budget. |
| Resource agent | Searches and ranks study material for a subject / topic. |
| Future & opportunity agent (Cheeku) | Finds and matches internships, jobs, hackathons, competitions and scholarships; plans competitive-exam prep (GATE, CAT, GRE, UPSC), the skills to learn next and higher studies. |
| Career planner agent | Builds and adapts skill roadmaps and resume. |
| Wellbeing agent | Check-ins and safe escalation to human help. |

Each agent's design, tools, prompts and evaluation will be documented in [`docs/agents/`](agents/README.md).

## 6. Principles

1. **Specific over generic.** Use the student's real data to answer; avoid motivational filler.
2. **Numbers are computed, not guessed.** Attendance and money maths is done by code; the AI explains it.
3. **Student data is private.** Timetables, money and health data stay with the student; minimal collection, explicit consent.
4. **Works on a cheap phone with patchy hostel Wi-Fi.**
5. **Personal first.** Version 1 is a private, personal assistant; students share things with each other through their own channels (WhatsApp). Social features come in Version 2 ([ADR 0007](decisions/0007-personal-first-social-in-v2.md)).
6. **Always room to grow.** Every feature is a plug-in module with its own guide mascot; new features can be added at any time without rewriting existing ones ([ADR 0011](decisions/0011-pluggable-feature-modules.md), [checklist](adding-a-feature.md)).
7. **Honest about limits.** Health, mental-health and financial matters point to real professionals when needed.

## 7. Proposed rollout

| Phase | Scope |
|---|---|
| **Phase 1** ✅ decided | **Attendance & classes only**: timetable (table + photo), marking, exact maths, go/skip suggestions, leave planner, graphs, attendance assistant, exam & trip-home predictor. [Spec](phases/phase-1-attendance.md) · [ADR 0005](decisions/0005-phase-1-scope-attendance.md) |
| Phase 2 | Expenses + budget, "Kya Karu?" orchestrator across domains, daily brief. |
| Phase 3 | Future & opportunity agent (Cheeku), study agent (Gajju, "Help me study"). |
| Phase 4 | Diet, bill splitting, hostel-life tools, career roadmaps, wellbeing. |
| **Version 2** (social) | Shared class timetables, crowdsourced seniors' exam schedules per college/course, seniors network, campus resource library, community features. |

Phases 1–4 make up **Version 1: a personal assistant**, with no data shared between students. *Phases 2–4 and the Version 2 contents are still a draft.*

## 8. Open questions

- ~~Platform: mobile app, web app (PWA), or both? Which first?~~ → **PWA first** ([ADR 0002](decisions/0002-platform-pwa-first.md)).
- ~~Tech stack (frontend, backend, database, AI/LLM provider, agent framework).~~ → Baseline set in [ADR 0003](decisions/0003-initial-tech-stack.md) and [ADR 0004](decisions/0004-agent-architecture.md); further choices made along the way.
- Target market: India-first? One pilot college?
- Solo build or team? Timeline for the MVP?
- Monetisation: free, freemium, college partnerships?

Answers become decision records in [`docs/decisions/`](decisions/README.md).

# Project structure

**Status:** Scaffolded 2026-12-19: `apps/web` and `packages/core` exist; `packages/db` and `packages/agents` are created when Phase 1 needs storage and the assistant. **Last updated:** 2026-12-19 (attendance setup screens)

```
kya-karu/
├── apps/
│   └── web/              Next.js PWA: pages, UI, service worker, and the /api/v1 route handlers
│       ├── public/icons/ App icons (192, 512, maskable, Apple), made once from one SVG
│       ├── app/          Routes: (site)/ = the website at / (ADR 0035) and the guide pages at /guides/<id> (ADR 0039, words in lib/guide-profiles.ts); (app)/ = the app: /home, /ask, /squad, /me, /offline, /share + share-target (Share to KYA KARU, ADR 0034), sw.js (service worker, ADR 0032), manifest.ts, (features)/<feature>/, api/timetable-photo (AI photo reading: timetables, exam schedules, college calendars), api/bunty (chat helper)
│       ├── components/   Shared UI: bottom-nav (phones), side-nav (desktop), bunty-host (pop-ups + Ask Bunty), bunty-settings, ai-key-sheet, ui, charts, pwa (offline pill + install card), exams-card (exam dates in Dates & target), exam-timetable (Timetable → Exams), holiday-hub (Holidays & exams type tabs + home-trip planner), breaks-card + subject-targets (Dates & target), semester-lock (archives the semester after its final day), browser-bunty (hands reminders to the Bunty extension), ticket-plan (booking per trip), graph-bits + semester-archive (My semesters report and graphs), site/ (website: sheru-stage, site-menu, site-motion, squad-track)
│       ├── public/mascots/  the guides' clips and stills (ADR 0036), registered in lib/mascots.ts
│       └── lib/          App-only helpers: store.ts (device storage, ADR 0017), model.ts (stored data → core inputs), sample.ts,
│                         bunty.ts (words), bunty-bus.ts (pop-ups), trip-impact.ts (what a trip does to attendance, how long you can stay; ADR 0050), browser-feed.ts (the 7-day reminder list for the Bunty extension; ADR 0051), bunty-react.ts (reactions), ai-key.ts (student's own AI key, device only),
│                         exams.ts (exam schedules the app knows + reading dates from text/tables), trips.ts (ticket booking per saved trip, ADR 0049),
│                         calendar-export.ts (classes, holidays, exams, trips → calendar events),
│                         pwa.ts (service worker registration, install prompt, online state), offline-pages.ts (screens saved for offline), reminders.ts (evening + booking reminders due, ADR 0033), shared-file.ts (Share to KYA KARU handoff, ADR 0034),
│                         college-calendar.ts (academic calendar from text/tables/AI), local-holidays.ts (yearly local-holiday question),
│                         photo/ (schema, prompt, providers, readers = server AI calls, grid = tables → timetable, messages = shared error text,
│                         files = Excel/Word/CSV/PDF on the device, convert, demo; tests beside each)
├── packages/
│   ├── core/             Pure TypeScript domain logic. No I/O, no framework. Heavily unit-tested.
│   │   └── src/          features.ts (the feature registry), attendance/ (maths, suggestions, day plan),
│   │                     calendar/ (working days, sessions, local.ts = yearly local-holiday question, ics.ts = .ics calendar files, data/ = national holiday lists per year)
│   ├── db/               Drizzle schema, migrations, and typed queries
│   └── agents/           Claude agents: orchestrator, tools (Zod-typed), prompts, evals
├── design/
│   ├── explorations/     Throwaway design experiments (not shipped); see docs/design/
│   └── prototypes/       Approved-direction prototypes, ported into apps/ later
│       └── home/         Home page prototype; drop mascot renders in assets/mascots/
├── extensions/bunty/     Bunty browser extension (ADR 0051): manifest, bridge.js (KYA KARU site only), background.js (alarms → notifications), popup. Not a workspace member, no build step
├── docs/                 All documentation (vision, ADRs, agents, build log, ...)
├── package.json          Workspace scripts (dev, check, build); pins pnpm via Corepack
├── pnpm-workspace.yaml   Workspace members: apps/*, packages/* (design/ stays outside)
├── turbo.json            Task pipeline
├── tsconfig.base.json    Shared strict TypeScript settings
├── CLAUDE.md             Rules for AI assistants working in this repo
└── README.md
```

## Feature modules

Each feature (attendance, money, …) is a module with the same four folders: `packages/core/src/<feature>/`, `packages/db/src/<feature>/`, `packages/agents/src/<feature>/`, `apps/web/app/(features)/<feature>/`. One registry, `packages/core/src/features.ts`, lists every feature; navigation, the home page and the orchestrator read from it. See [ADR 0011](decisions/0011-pluggable-feature-modules.md) and [adding-a-feature.md](adding-a-feature.md).

## Dependency rules

```
apps/web  ──►  packages/agents  ──►  packages/core
    │                │
    └──────────►  packages/db  ──►  packages/core (types only)
```

- `core` depends on nothing. Any number the user sees (attendance %, classes you can skip, money left) is computed here.
- `agents` never calculates; it calls `core` through tools and explains the result.
- `agents` and `db` must not import from `apps/web`.
- Only `apps/web` knows about HTTP, cookies and the browser.
- A feature module never imports from another feature's folders.

New packages are added only when needed, with an entry here and (if significant) an ADR.

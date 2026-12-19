# Project structure

**Status:** Planned (folders are created when the repo is scaffolded). **Last updated:** 2026-12-19

```
kya-karu/
├── apps/
│   └── web/              Next.js PWA: pages, UI, service worker, and the /api/v1 route handlers
├── packages/
│   ├── core/             Pure TypeScript domain logic: attendance maths, bunk calculator,
│   │                     budget forecasting. No I/O, no framework. Heavily unit-tested.
│   ├── db/               Drizzle schema, migrations, and typed queries
│   └── agents/           Claude agents: orchestrator, tools (Zod-typed), prompts, evals
├── design/
│   ├── explorations/     Throwaway design experiments (not shipped); see docs/design/
│   └── prototypes/       Approved-direction prototypes, ported into apps/ later
│       └── home/         Home page prototype; drop mascot renders in assets/mascots/
├── docs/                 All documentation (vision, ADRs, agents, build log, ...)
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

# 0003 — Initial tech stack

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Claude (delegated by the founder: "decide along the way")

## Context

The founder delegated tech choices to be made as the build goes. This ADR fixes a **starting baseline** so scaffolding can begin; any later addition or swap gets its own ADR (see "How we add new tech" in [`03-tech-stack.md`](../03-tech-stack.md)).

Constraints:
- Mobile-first, offline-capable PWA ([ADR 0002](0002-platform-pwa-first.md)).
- Business logic must be reusable by a future native app → expose it through an API, not only through UI code.
- Heavy AI-agent work (see [vision §5](../01-vision.md#5-the-ai-agent-layer-initial-concept)).
- Likely a small team / solo founder → one language, managed services, generous free tiers, low ops.
- Indian student users → cheap phones, patchy networks; keep bundles small.

## Options considered

### Language
- **TypeScript everywhere** (chosen): one language for UI, API, agents and shared logic; shared types end-to-end; first-class Anthropic SDK with typed tool helpers (`betaZodTool`).
- TypeScript frontend + Python backend: Python has the richest AI/data ecosystem, but two languages, two toolchains, duplicated types. Not worth it at this stage; revisit if we need Python-only ML.

### Frontend / PWA
- **Next.js (App Router) + React** (chosen): mature, large ecosystem, server components cut JS sent to phones, built-in API route handlers, good PWA path (Serwist).
- Vite + React SPA: lighter, but we'd need a separate backend anyway and lose server rendering.
- SvelteKit: smaller bundles, but smaller ecosystem and hiring pool.

### Database / auth
- **PostgreSQL on Supabase + Drizzle ORM** (chosen): relational data fits (students, subjects, attendance records, expenses); Supabase bundles auth, storage and `pgvector` (needed later for resource search); Drizzle is type-safe and SQL-close.
- Firebase/Firestore: great offline sync, but NoSQL makes attendance/budget queries and reporting awkward; vendor lock-in.
- Self-hosted Postgres: more ops than a small team needs.

### Hosting
- **Vercel (app) + Supabase (data)** (chosen): zero-ops deploys, preview URLs per branch, free tiers for the MVP.

## Decision

| Layer | Choice |
|---|---|
| Language | TypeScript (strict) |
| Monorepo | pnpm workspaces + Turborepo |
| Web app / PWA | Next.js (App Router), React, Tailwind CSS, shadcn/ui |
| PWA plumbing | Serwist (service worker), Web App Manifest, Web Push (VAPID) |
| Offline storage | IndexedDB via Dexie, with a sync queue to the API |
| API | Next.js Route Handlers under `/api/v1`, validated with Zod |
| Database | PostgreSQL (Supabase), Drizzle ORM + migrations |
| Auth | Supabase Auth (Google sign-in + email OTP) |
| AI | Claude via the official Anthropic TypeScript SDK (details in [ADR 0004](0004-agent-architecture.md)) |
| Testing | Vitest (unit), Playwright (end-to-end) |
| Hosting | Vercel + Supabase |

## Consequences

- Attendance and budget maths lives in a pure-TypeScript `core` package with no I/O, so it is unit-tested and shared by UI, API and agent tools ("numbers are computed, not guessed").
- Offline-first sync is our own code (Dexie queue → API); conflict rules must be documented when built.
- Vendor dependencies: Vercel and Supabase. Both are replaceable (standard Next.js and Postgres) but migration would take effort.
- Background jobs (daily brief, opportunity scanning) are **not decided yet**; they will get their own ADR when built.

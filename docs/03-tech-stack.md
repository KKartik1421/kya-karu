# Tech stack

The current stack at a glance. **Why** each piece was chosen lives in the linked ADRs.

**Last updated:** 2026-12-19

| Layer | Tech | Decided in |
|---|---|---|
| Platform | Mobile-first PWA | [ADR 0002](decisions/0002-platform-pwa-first.md) |
| Language | TypeScript (strict) | [ADR 0003](decisions/0003-initial-tech-stack.md) |
| Monorepo | pnpm workspaces + Turborepo | ADR 0003 |
| Web app | Next.js (App Router), React, Tailwind CSS, shadcn/ui | ADR 0003 |
| PWA | Serwist service worker, Web App Manifest, Web Push | ADR 0003 |
| Offline data | IndexedDB (Dexie) + sync queue | ADR 0003 |
| API | Next.js Route Handlers, `/api/v1`, Zod validation | ADR 0003 |
| Database | PostgreSQL on Supabase, Drizzle ORM | ADR 0003 |
| Auth | Supabase Auth (Google, email OTP) | ADR 0003 |
| AI: interactive agents | Claude Messages API + Tool Runner (`@anthropic-ai/sdk`), model `claude-opus-5-5` | [ADR 0004](decisions/0004-agent-architecture.md) |
| AI: background agents | Claude Managed Agents (candidate, decided per agent) | ADR 0004 |
| Background jobs | *Not decided yet* | — |
| Testing | Vitest, Playwright | ADR 0003 |
| Hosting | Vercel + Supabase | ADR 0003 |

## How we add new tech

The founder delegated stack choices to be made **along the way**. So:

1. Add a library, service or tool only when a feature actually needs it.
2. Prefer: TypeScript-native, actively maintained, free tier, and small enough for a small team to run.
3. Anything beyond a tiny utility gets an ADR (options considered, why this one) and a row in the table above.
4. Removing or replacing tech also gets an ADR that supersedes the original.

## Local setup

*To be written when the repo is scaffolded.* Will cover Node/pnpm versions, environment variables, Supabase local dev, and Claude API credentials (`ant auth login` or `ANTHROPIC_API_KEY`).

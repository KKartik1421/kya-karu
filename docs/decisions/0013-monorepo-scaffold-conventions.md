# 0013 — Monorepo scaffold conventions

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Claude (delegated tech choices, see CLAUDE.md rule 6)

## Context

ADR 0003 chose the stack (pnpm + Turborepo, Next.js, Tailwind, Vitest, TypeScript). Scaffolding it needed a few smaller choices: versions, how workspace packages are consumed, and what to leave out until a feature needs it.

## Options considered

### Internal packages: build step vs. TypeScript source ("just-in-time")
- **Build each package to `dist/`:** cleaner boundaries, but every change needs a rebuild and watch processes.
- **Ship TypeScript source, let Next compile it (chosen):** `packages/core` exports `./src/*.ts`; `apps/web` lists it in `transpilePackages`. No build step, instant changes, one compiler. Fine while every consumer is a bundler or Vitest.

### TypeScript 7 (native) vs. 6
- **TypeScript 7 (latest):** much faster, but it doesn't offer the JavaScript API that `next build` uses to type-check.
- **TypeScript 6.0 (chosen):** works with Next's type-check. Revisit when Next supports the native compiler.

### Getting pnpm
- **Require a global pnpm install:** one more thing to install.
- **Corepack + `packageManager` field (chosen):** Node 22 ships Corepack; `"packageManager": "pnpm@10.34.10"` pins the exact version for everyone.

## Decision

- Versions: Node ≥ 22, pnpm 10.34 (via Corepack), Turborepo 2.11, TypeScript ~6.0.3, Next.js 16.5, React 19.3, Tailwind CSS 4.3 (CSS-first `@theme` tokens, no config file), Vitest 5.1.
- Internal packages ship TypeScript source, imported without file extensions (`moduleResolution: Bundler`).
- Strict TypeScript everywhere (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` in core).
- Design tokens live in `apps/web/app/globals.css` (`@theme`): same values as the prototype (ADR 0008/0009).
- Fonts via `next/font/google`: Archivo (variable weight + width), Mukta for Devanagari.
- PWA basics via Next's built-in `app/manifest.ts` and `app/icon.svg` (no extra library yet).
- **Not added yet**, each waits for the feature that needs it (with its own ADR if significant): shadcn/ui, Serwist service worker, Dexie, Supabase/Drizzle (`packages/db`), the Anthropic SDK (`packages/agents`), ESLint, Playwright.

## Consequences

- `pnpm check` runs typecheck + tests across the workspace; `pnpm build` builds the app.
- If a non-bundler consumer appears (e.g. a Node worker), core will need a build step.
- Moving to TypeScript 7 later is a version bump plus re-checking the Next build.

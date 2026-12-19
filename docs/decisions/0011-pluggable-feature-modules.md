# 0011 — Features are pluggable modules, driven by one feature registry

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder (requirement: "keep room for future functionality"); Claude (design)

## Context

KYA KARU will keep growing: the current roadmap already has attendance, money, food, resources, opportunities, wellbeing and a community version, and the founder expects to add more later. Each feature has its own mascot guide ([ADR 0010](0010-mascot-squad.md)) and its own agent ([ADR 0004](0004-agent-architecture.md)). If features are wired in by hand across the app, every new one means touching navigation, the home page, the assistant and the database, and old code gets in the way.

## Options considered

### Option A — Build features directly into shared screens and code
- Pros: fastest for the first feature.
- Cons: each new feature needs edits everywhere; features become tangled; hard to switch one off or launch one gradually.

### Option B — Each feature is a self-contained module, listed in one feature registry (chosen)
- Pros: adding a feature means adding a module and one registry entry; navigation, home page cards, the squad list and the assistant's routing all read from the registry; features can be turned on/off or rolled out gradually.
- Cons: a little more structure up front.

## Decision

1. **Every feature is a module** with the same shape (see [`docs/adding-a-feature.md`](../adding-a-feature.md)):
   - `packages/core/src/<feature>/`: its pure logic and maths, with tests;
   - `packages/db/src/<feature>/`: its own tables, linked to the shared `Student`;
   - `packages/agents/src/<feature>/`: its agent (tools, prompt, mascot voice, evals);
   - `apps/web/app/(features)/<feature>/`: its screens.
2. **One feature registry** (`packages/core/src/features.ts`) lists every feature: id, name, guide mascot, icon, route, phase, status (`live` / `beta` / `coming-soon` / `off`). These all read from it, so none of them hard-code features:
   - app navigation and the feature hub;
   - home page squad cards and roadmap;
   - the "Kya Karu?" orchestrator's list of specialists (each feature's agent is registered as a tool).
3. **Navigation is built to grow:** the bottom bar stays fixed and small (Home · Ask Sheru · Squad · Me); features live inside the **Squad hub**, which can hold any number of guides. No feature ever needs its own permanent bottom tab.
4. **Features don't import each other.** They share data only through `core` types and the shared `Student`; cross-feature answers go through the orchestrator.
5. **Shared design system:** all features use the same tokens and components; a feature adds its guide, never a new visual style.

## Consequences

- Phase 1 (attendance) is built as the first module, following this shape exactly, so it becomes the template.
- Adding a feature later = follow the checklist; no rewrite of existing features.
- The home page prototype's squad cards and roadmap become registry-driven when ported to `apps/web`.
- The database uses one migration set per feature module, so new features add tables without changing existing ones.

# Adding a new feature

KYA KARU is built so any new feature plugs in without rewriting existing ones ([ADR 0011](decisions/0011-pluggable-feature-modules.md)). Follow this checklist every time; the attendance module (Phase 1) is the reference example.

## 1. Decide and document
- [ ] Write the feature spec in `docs/phases/` (problem, goals, features, data, open questions, definition of done), like [phase-1-attendance.md](phases/phase-1-attendance.md).
- [ ] Write an ADR for adding it (why now, what's in and out of scope).
- [ ] Pick its **guide mascot** (an animal from campus life, same style rules as the squad) and add it to [02-mascot.md §8b](design/02-mascot.md) and [ADR 0010](decisions/0010-mascot-squad.md)'s cast via a new ADR.

## 2. Register it
- [ ] Add one entry to the feature registry (`packages/core/src/features.ts`): `id`, `name`, `guide`, `icon`, `route`, `phase`, `status` (start as `coming-soon` or `off`).
- [ ] That entry alone makes it appear in the Squad hub, on the home page squad cards and roadmap, and in the orchestrator's list of specialists, once its status allows.

## 3. Build the module (same shape every time)
| Layer | Folder | Contains |
|---|---|---|
| Logic | `packages/core/src/<feature>/` | Pure functions and maths, no I/O; unit tests for every edge case |
| Data | `packages/db/src/<feature>/` | Its own tables (linked to the shared `Student`), its own migrations |
| Agent | `packages/agents/src/<feature>/` | Tools, system prompt in the guide's voice, eval set |
| Screens | `apps/web/app/(features)/<feature>/` | Its pages, built only from the shared design system |

Rules:
- [ ] Doesn't import from another feature's folders. Shared things go in `core` (types) or the design system.
- [ ] Every number the user sees is computed in its `core` folder, never by the AI.
- [ ] Works offline where it makes sense; says clearly when it needs a connection.
- [ ] Uses existing tokens and components; adds its guide, never a new visual style.

## 4. Connect the agent
- [ ] Register the feature's agent as a specialist tool for the orchestrator (Sheru), so "Kya Karu?" questions can reach it.
- [ ] Write its agent doc in `docs/agents/<feature>-agent.md` (purpose, tools, prompt design, mascot voice, guardrails, evals).

## 5. Launch
- [ ] Generate the guide's renders and loops; add them to the assets folder.
- [ ] Switch the registry status to `beta`, then `live`.
- [ ] Add a build-log entry and update [03-tech-stack.md](03-tech-stack.md) if new tech was needed (with its own ADR).

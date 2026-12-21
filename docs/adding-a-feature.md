# Adding a new feature

KYA KARU is built so any new feature plugs in without rewriting existing ones ([ADR 0011](decisions/0011-pluggable-feature-modules.md)). Follow this checklist every time; the attendance module (Phase 1) is the reference example.

## 1. Decide and document
- [ ] Write the feature spec in `docs/phases/` (problem, goals, features, data, open questions, definition of done), like [phase-1-attendance.md](phases/phase-1-attendance.md).
- [ ] Write an ADR for adding it (why now, what's in and out of scope).
- [ ] Pick its **guide mascot** (an animal from campus life, same style rules as the squad) and add it to [02-mascot.md §8b](design/02-mascot.md) and [ADR 0010](decisions/0010-mascot-squad.md)'s cast via a new ADR.

## 2. Register it
- [ ] Add one entry to the feature registry (`packages/core/src/features.ts`): `id`, `name`, `tagline`, `pitch` (a short verb phrase after the guide's name, e.g. "plans your study hours and runs focus mode": the website hero lists every guide this way), `highlights` (3–9 plain-language bullets: they show on the website homepage, ADR 0035), `details` once the guide is live or in beta (one list per highlight, same order: every feature that card covers; the homepage card opens into this list, ADR 0057, and a test checks the counts match), `guide`, `route`, `phase`, `status` (start as `coming-soon` or `off`). The website, menus and roadmap pick it up automatically.
- [ ] When the guide's pictures and clips exist: register them in `apps/web/lib/mascots.ts`; when the feature goes live, give each highlight a small card illustration in `apps/web/components/site/reel-visuals.tsx` (same order as `highlights`), plus card icons in `GUIDE_ICONS` and the guide's colour in `GUIDE_COLORS` (`lib/mascots.ts`), and a `face` crop in `GUIDE_MEDIA` so their round face shows in the squad dock and the app's side menu (ADR 0058). The guide picker on the homepage lists every guide automatically.
- [ ] Add the guide's **intro questions** to its registry entry: `intro` (a few optional questions: text, pick one, pick many; `showIf` for follow-ups) and `introHello` (one line in the guide's voice). They show up in the after-login welcome by themselves; read the answers from `profile.answers[<id>]` (ADR 0054). Store anything per student through `scopedKey` (ADR 0053).
- [ ] Add the guide's page words to `apps/web/lib/guide-profiles.ts` (who they are, a normal day, what they can and can't see; ADR 0039). Their page at `/guides/<id>` is built from it.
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
- [ ] Works offline where it makes sense; says clearly when it needs a connection. New screens go in `apps/web/lib/offline-pages.ts` (a test fails until they do); the feature's home route is added from the registry automatically (ADR 0032).
- [ ] Uses existing tokens and components; adds its guide, never a new visual style.

## 4. Connect the agent
- [ ] Register the feature's agent as a specialist tool for the orchestrator (Sheru), so "Kya Karu?" questions can reach it.
- [ ] Write its agent doc in `docs/agents/<feature>-agent.md` (purpose, tools, prompt design, mascot voice, guardrails, evals).

## 5. Launch
- [ ] Generate the guide's renders and loops; add them to the assets folder.
- [ ] Switch the registry status to `beta`, then `live`.
- [ ] Add a build-log entry and update [03-tech-stack.md](03-tech-stack.md) if new tech was needed (with its own ADR).

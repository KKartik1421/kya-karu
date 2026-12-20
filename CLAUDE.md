# KYA KARU: instructions for AI assistants

KYA KARU is an AI-first companion app for students living away from home (hostelers): attendance, money, food, study resources, career/opportunities and hostel life, powered by specialised AI agents. Start with [docs/01-vision.md](docs/01-vision.md).

## Primary design rule: attraction first

KYA KARU is for students, and **attraction is the deciding factor**. Whenever an animation, hover effect, micro-interaction, transition or trending visual style would make the app look cooler, **add it without asking**; the founder will say "remove it" if they don't like it. Log every addition in `docs/design/additions.md`. Keep it smooth on low-end phones, respect `prefers-reduced-motion`, never hide the numbers, and stay within the ADR 0008 visual language. See ADR 0012.

## Documentation is a requirement, not an extra

The founder wants **everything** documented as it is built. When you work in this repo:

1. **Decisions** → any significant choice (library, framework, architecture, data model, scope, model/provider, agent design) gets an ADR in `docs/decisions/` using `_template.md`, and a row in the index in `docs/decisions/README.md`. Include rejected options and why.
2. **Build log** → add a short dated entry (newest first) to `docs/build-log.md` for each meaningful work session: what was built, decided, learned, and what's next.
3. **Agents** → every AI agent gets `docs/agents/<agent-name>.md` covering purpose, inputs, tools, prompt design, model choice, guardrails, evaluation, and build history. Update it whenever the agent changes.
4. **Structure, stack, workflows** → keep `docs/03-tech-stack.md`, `docs/04-project-structure.md`, `docs/05-workflows.md` current once they exist (see `docs/README.md` for the planned set). Create them when the relevant work first happens.
5. Never rewrite an accepted ADR: supersede it with a new one.
6. **Tech choices are delegated to you**, made along the way: add tech only when a feature needs it, following "How we add new tech" in `docs/03-tech-stack.md`. Respect the dependency rules in `docs/04-project-structure.md`.
7. **Keep room for future features.** Every feature is a self-contained module registered in the feature registry; never hard-code a feature list in navigation, the home page or the orchestrator. Follow `docs/adding-a-feature.md` (ADR 0011).

Treat a code change as unfinished until its docs are updated.

## Product principles (from the vision)

- Specific answers from the student's real data, not generic advice.
- Attendance and money maths is computed in code; the LLM explains, it doesn't calculate.
- Student data is private: minimal collection, explicit consent.
- Must work on low-end phones and patchy hostel Wi-Fi.
- Health, mental-health and financial topics route to real professionals when needed.

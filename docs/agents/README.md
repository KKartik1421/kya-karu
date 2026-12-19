# AI agents

This folder documents **how each AI agent is designed, built and evaluated**. One file per agent, named `<agent-name>.md` (e.g. `attendance-agent.md`).

The initial list of planned agents lives in the [vision doc](../01-vision.md#5-the-ai-agent-layer-initial-concept).

## What every agent doc must cover

1. **Purpose:** the student questions this agent answers.
2. **Inputs:** what data and context it receives.
3. **Tools:** each tool/function it can call, with parameters and what it returns.
4. **Prompt design:** system prompt and the reasoning behind it (keep the actual prompt in code, link to it).
5. **Model choice:** which model and why (cost, speed, quality).
6. **Guardrails:** what it must never do; when it hands off to a human or another agent.
7. **Evaluation:** test cases (question → expected behaviour), how quality is measured.
8. **Build history:** dated notes on what was tried, what failed, what changed.

## Agents

Each agent has a **mascot guide** that is its face and voice ([ADR 0010](../decisions/0010-mascot-squad.md)). The agent doc records the mascot's voice and sample lines.

| Agent | Mascot | Doc | Status |
|---|---|---|---|
| Attendance (Phase 1: chat assistant + timetable/holiday/exam photo extraction) | Bunty 🐓 | — | **Next to build** |
| Orchestrator ("Kya Karu?") | Sheru 🐕 | — | Planned (Phase 2) |
| Finance | Gilli 🐿️ | — | Planned (Phase 2) |
| Resource | Gajju 🐘 | — | Planned (Phase 3) |
| Opportunity + career planner | Cheeku 🦅 | — | Planned (Phase 3) |
| Nutrition | Mausi 🐈 | — | Planned (Phase 4) |
| Wellbeing | Kachhu 🐢 | — | Planned (Phase 4) |

*Cast approved by the founder; see ADR 0010.*

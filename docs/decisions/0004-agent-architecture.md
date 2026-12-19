# 0004 — AI agent architecture

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Claude (delegated by the founder)

## Context

KYA KARU is built around AI agents (vision §5). There are two very different kinds of agent work:

1. **Interactive, per-student agents:** the "Kya Karu?" chat and its helpers (attendance, finance, nutrition). They answer in seconds, run many times a day per student, and their tools are *our own* functions over the student's data (e.g. `get_attendance`, `simulate_skip`, `get_budget_status`).
2. **Background research agents:** opportunity, resource and career agents that browse the web, read many pages and compile results, often on a schedule (e.g. nightly internship scan).

## Options considered

### Option A — Claude Messages API with the SDK's Tool Runner (we host the loop)
- Pros: lowest latency and cost per chat turn; tools run in our API right next to our database; full control over auth and which student's data a tool can touch; streams straight into the chat UI.
- Cons: we own the loop, context management and any long-running work.

### Option B — Claude Managed Agents (Anthropic hosts the loop and a per-session sandbox)
- Pros: no harness to build; built-in sandbox, web tools, scheduled deployments, multi-agent workflows; versioned agent configs.
- Cons: beta; bills session runtime on top of tokens; keeps session history until deleted; a container per session is heavy for quick chat turns over our own DB.

### Option C — A third-party agent framework (LangChain, etc.)
- Cons: extra abstraction over a single provider; we'd still need the provider SDK for newer features. Rejected.

## Decision

- **Interactive agents → Option A.** Messages API via `@anthropic-ai/sdk`, Tool Runner with Zod-typed tools, streaming responses. The orchestrator is one Claude conversation with the specialist capabilities exposed as tools; we split into separate sub-agents only if evals show a need.
- **Background research agents → Option B is the leading candidate.** Decided per agent when we build it (each gets its own ADR).
- **Model:** `claude-opus-5-5` (Claude Opus 5.5, $4 / $20 per million input/output tokens), adaptive thinking, effort tuned per route (start `low` for chat, higher for planning). Moving any route to a cheaper model is a founder decision, made only after evals show quality holds.
- **Safety and robustness defaults:** check `stop_reason` (including `refusal`) before using output; enable server-side fallbacks; tool inputs validated with Zod; tools only ever see the authenticated student's own data.

## Consequences

- Agent code lives in `packages/agents` (tools, prompts, orchestrator); tools call `packages/core` for any maths.
- Every agent needs an eval set before it ships (see [`docs/agents/README.md`](../agents/README.md)).
- API key is a server-side secret only (Vercel env var); never shipped to the browser. Local dev uses `ant auth login` or `ANTHROPIC_API_KEY`.
- Cost per student is something we track from day one (log `usage` per request).

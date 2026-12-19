# 0001 — Record decisions as ADRs

**Status:** Accepted
**Date:** 2026-12-19
**Deciders:** Project founder

## Context

KYA KARU will involve many decisions across product, architecture, tech stack and AI agent design. The founder requires that decisions, workflows, project structure, tech stack and the agent-building process are all documented as the project is built.

## Options considered

### Option A — Keep decisions in chat / memory
- Pros: zero effort.
- Cons: lost over time; no one (including future contributors) can see why things are the way they are.

### Option B — One big design doc
- Pros: single place.
- Cons: gets rewritten, so history of *why* something changed is lost.

### Option C — Architecture Decision Records in the repo
- Pros: versioned with the code; each decision is small, dated and immutable; history is preserved via supersession.
- Cons: small discipline cost on each decision.

## Decision

Use ADRs in `docs/decisions/`, plus a dated build log (`docs/build-log.md`) for the day-to-day story of building.

## Consequences

- Every significant decision gets an ADR before or right after it is implemented.
- The ADR index in `docs/decisions/README.md` must be kept current.
- `CLAUDE.md` instructs AI assistants working on the repo to follow this.

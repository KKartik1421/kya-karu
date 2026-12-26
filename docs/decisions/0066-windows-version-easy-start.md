# 0066 — The GitHub version is for Windows, started with one double-click

**Status:** Accepted
**Date:** 2026-12-27
**Deciders:** Founder (GitHub holds the Windows version, the website will be a different version); Claude (how it starts)

## Context

Students download KYA KARU from GitHub ([ADR 0064](0064-download-version-app-lock.md)). Typing commands would lose most of them. The founder also wants it clear that the Windows version and the later website are two versions.

## Options considered

### Option A — A Windows program with everything inside (Electron or a bundled Node.js)
- Pros: nothing else to install.
- Cons: over 100 MB for each release, a build for every update, and a stronger Windows warning unless we pay for a signing certificate.

### Option B — One file to double-click, with Node.js installed by the student (chosen)
- Pros: no new dependency, works straight from GitHub's "Download ZIP", updates are just a new ZIP.
- Cons: students install Node.js once; the first start needs internet and a few minutes.

## Decision

`Start KYA KARU.bat` checks for Node.js and runs `scripts/start.mjs`, which installs and builds only when something changed, starts the app on port 3002 and opens the browser.

## Consequences

- Both versions come from the same code, switched by `apps/web/lib/edition.ts`. Everything Bunty does is in both; only sign-in, the extension, sharing from Android and phone notifications differ. The website build must not use `download.env`.
- The port must stay 3002: browsers save a plan per address, so another port would look empty.
- If students struggle with Node.js, move to option A.

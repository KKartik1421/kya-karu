# Workflows

How to work on KYA KARU day to day. **Last updated:** 2026-12-19

## First-time setup

1. Install **Node 22+** (see `.nvmrc`).
2. Turn on Corepack once, so the `pnpm` command exists (it uses the version pinned in `package.json`):
   ```powershell
   corepack enable
   ```
   If that fails with a permissions error on Windows, run the terminal as administrator once, or use `npm install -g pnpm@10.34.10` instead.
3. Install dependencies from the repo root:
   ```powershell
   pnpm install
   ```

## Photo reading settings (optional)

Excel, Word, CSV and text PDFs work with no setup. Reading **photos** needs at least one AI reader ([ADR 0025](decisions/0025-photo-reader-chain-own-keys-files.md)):

1. Copy `apps/web/.env.example` to `apps/web/.env.local` (never committed).
2. Pick what to use:
   - **Your Claude account (paid):** run `ant auth login` in your own terminal (or set `ANTHROPIC_API_KEY`). Each photo is one Opus call on your account.
   - **Free backup:** put a Google AI Studio key in `GEMINI_API_KEY`. On Google's free plan, Google may use the photos to improve its products.
   - **No paid reading at all:** set `PHOTO_READERS=none`. Students then add their own AI key in the app ("Use your own AI"), or upload files.
   - **A few free photos per student:** `PHOTO_FREE_LIMIT=2` (counted on the device until sign-in exists).
3. Restart `pnpm dev`.

Bunty's chat uses the same readers for messages his phrases miss (`CHAT_READERS`, defaulting to `PHOTO_READERS`), at most `CHAT_DAILY_LIMIT` (20) a day per student; see [ADR 0028](decisions/0028-bunty-ai-helper.md). Attendance maths, the graphs and phrase marking never use AI.

## Everyday commands (from the repo root)

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the web app at http://localhost:3000 |
| `pnpm check` | Typecheck + all tests, every package (run before committing) |
| `pnpm test` | Tests only |
| `pnpm build` | Production build of the web app |
| `pnpm --filter @kyakaru/core test:watch` | Re-runs core tests on every save |

## Adding things

- **A feature:** follow [adding-a-feature.md](adding-a-feature.md). Start with its registry entry in `packages/core/src/features.ts`.
- **A number the student sees:** write it as a pure function in `packages/core`, with tests, before any screen uses it. Prefer a brute-force check in the tests (see `attendance/maths.test.ts`), which already caught one bug in the spec's formula.
- **New tech:** follow "How we add new tech" in [03-tech-stack.md](03-tech-stack.md).
- **A design touch** (animation, hover, effect): add it, then log it in [design/additions.md](design/additions.md) (ADR 0012).

## Testing offline and install (ADR 0032)

The service worker only runs in production builds, so the dev server always shows fresh code.

1. `pnpm build`, then start the `web-prod` preview (port 3001, in `.claude/launch.json`), or `node apps/web/node_modules/next/dist/bin/next start apps/web --port 3001`.
2. Open http://localhost:3001 once and wait a few seconds: the worker saves every screen.
3. Stop the server (or use the browser's offline mode) and reload: the app should still open, with the offline pill.
4. To reset: browser DevTools → Application → Service workers → Unregister, and Clear storage. Port 3001 keeps its own data, separate from the dev server's.

New screen? Add it to `apps/web/lib/offline-pages.ts`; `pnpm check` fails until you do.

## Trying the Bunty browser extension (ADR 0051)

1. Start the app (`pnpm dev`).
2. Chrome or Edge: open `chrome://extensions`, switch on **Developer mode**, **Load unpacked**. In the folder window paste `F:\KYA KARU\extensions\bunty` into the address bar, Enter, **Select Folder**.
3. Open `http://localhost:3000` once. Bunty's settings now say "Bunty in your whole browser: On".
4. Click the Bunty toolbar icon (pin it from the 🧩 menu): pick the morning time, then **Show a test reminder**. On Windows, Chrome's notifications must be allowed (Settings → System → Notifications).
5. After changing `extensions/bunty/`, press the reload ↻ on its card in `chrome://extensions`.

## Yearly tasks

- **Indian holiday and festival list:** before each year starts, copy next year's major holidays and festivals (all religions) from **drikpanchang.com's Indian calendar**, spot-checking against timeanddate.com only for typos and the gazetted / restricted / observance type. Add it as `packages/core/src/calendar/data/india-<year>.ts` (copy the 2027 file), register it in `data/index.ts`, and run `pnpm check` (tests check every date against its printed weekday and that there are 17 national holidays). Where the two sites disagree, use drikpanchang's date and note the difference in a comment ([ADR 0016](decisions/0016-holidays-from-indian-calendar.md)).

## Documentation

A change isn't finished until its docs are updated: ADR for decisions, a build-log entry per work session, agent docs for agents (see CLAUDE.md).

## Design prototypes

`design/` holds standalone HTML prototypes outside the pnpm workspace. The Claude desktop app's preview configs in `.claude/launch.json` serve them (`home-prototype`, design explorations) and the real app (`web`).

## Re-checking ticket booking rules

The trip-home plan uses `BOOKING_RULES` in `packages/core/src/calendar/exams.ts` (train: 60 days ahead, 8 AM; Tatkal the day before, 10 AM AC / 11 AM non-AC; bus: about 30 days). Each rule has a `checked` date. When Indian Railways changes its rules, update the numbers and the date, and the tests in `exams.test.ts`.

# Tech stack

The current stack at a glance. **Why** each piece was chosen lives in the linked ADRs.

**Last updated:** 2026-12-22 (login email limits). *In use* now: TypeScript, pnpm, Turborepo, Next.js, React, Tailwind, Vitest (core and web), `@anthropic-ai/sdk` + Zod (timetable photo reading, ADR 0023), `read-excel-file`, `mammoth`, `pdfjs-dist` (timetable files, ADR 0025). Everything else in the table is chosen but not added until a feature needs it.

| Layer | Tech | Decided in |
|---|---|---|
| Platform | Web app (PWA), web-centric design, works in phone browsers; mobile app paused | [ADR 0002](decisions/0002-platform-pwa-first.md), [ADR 0020](decisions/0020-web-first-mobile-app-paused.md) |
| Language | TypeScript 6.0 (strict); Node ≥ 22 | [ADR 0003](decisions/0003-initial-tech-stack.md), ADR 0013 |
| Monorepo | pnpm 10 (via Corepack) workspaces + Turborepo 2 | ADR 0003, [ADR 0013](decisions/0013-monorepo-scaffold-conventions.md) |
| Web app | Next.js 16 (App Router), React 19, Tailwind CSS 4; shadcn/ui when first needed | ADR 0003, ADR 0013 |
| PWA | Hand-written service worker served at `/sw.js` (no library), Web App Manifest from `app/manifest.ts`; Web Push still to come | ADR 0003, [ADR 0032](decisions/0032-offline-and-installable.md) |
| Website motion | Lenis 1.3 (smooth wheel scrolling), CSS keyframes and one requestAnimationFrame loop; scroll-scrubbed MP4 (every frame a keyframe) for Sheru | [ADR 0035](decisions/0035-website-homepage.md) |
| Offline data | Now: one versioned JSON document in localStorage behind `apps/web/lib/store.ts`. Later: IndexedDB (Dexie) + sync queue | ADR 0017, ADR 0003 |
| API | Next.js Route Handlers, `/api/v1`, Zod validation | ADR 0003 |
| Database | PostgreSQL on Supabase, Drizzle ORM | ADR 0003 |
| Auth | Supabase Auth (Google, email OTP) | ADR 0003 |
| AI: interactive agents | Claude Messages API + Tool Runner (`@anthropic-ai/sdk`), model `claude-opus-5-5` | [ADR 0004](decisions/0004-agent-architecture.md) |
| Photo reading (no AI service) | `tesseract.js` 7.0 (Apache-2.0, WebAssembly, runs on the phone) + `@tesseract.js-data/eng` 1.0 (MIT, the 3 MB "best_int" file) + our own table finder. Loaded only when a photo is picked | [ADR 0063](decisions/0063-photos-read-on-the-phone.md) |
| AI: photo reading (backup) | Chain: `@anthropic-ai/sdk` 1.23 structured outputs (`beta.messages.parse` + `zodOutputFormat`) with server-side refusal fallback → Gemini free plan → the student's own key (Gemini, OpenAI, Claude, DeepSeek; OpenAI-format chat via `fetch`). Zod 4 checks every reply | [ADR 0023](decisions/0023-timetable-photo-claude.md), [ADR 0025](decisions/0025-photo-reader-chain-own-keys-files.md) |
| Timetable files (no AI) | `read-excel-file` 9 (MIT, .xlsx), `mammoth` 1.13 (BSD-2, .docx → HTML), `pdfjs-dist` 6 (Apache-2.0, text + positions; renders scanned pages for the AI), own CSV parser. All loaded only when that file type is picked | [ADR 0025](decisions/0025-photo-reader-chain-own-keys-files.md) |
| AI: background agents | Claude Managed Agents (candidate, decided per agent) | ADR 0004 |
| Background jobs | *Not decided yet* | — |
| Login checks | Own route `/api/auth/otp` (HMAC-signed tickets, `node:crypto`), email through Brevo or Resend over HTTPS (no SDK), password hashing with Web Crypto PBKDF2-SHA256 on the device | [ADR 0055](decisions/0055-email-code-and-password.md) |
| Login email limits | `lib/auth/limits.ts`: Upstash Redis REST over `fetch` (optional, no library), else server memory; Cloudflare Turnstile human check (optional) | [ADR 0060](decisions/0060-login-email-abuse-limits.md) |
| Phone reminders | Telegram Bot API over `fetch` (no library), long polling; `apps/bot` runs with `tsx` 4 (MIT), Node's own `http` and `fs` | [ADR 0056](decisions/0056-bunty-on-telegram.md) |
| Telegram bot hosting | Cloudflare Workers free plan: webhook, cron trigger, one Durable Object; `wrangler` 4 through `npx`, not installed | [ADR 0065](decisions/0065-telegram-bot-on-cloudflare.md) |
| QR codes | `uqr` 0.1 (MIT, no dependencies), drawn as one SVG path in `components/qr-code.tsx` | [ADR 0056](decisions/0056-bunty-on-telegram.md) addendum |
| Browser reminders | Bunty extension, Manifest V3 (`chrome.alarms` + `chrome.notifications` + `chrome.storage`, no libraries, no build step), in `extensions/bunty/`; not published yet | [ADR 0051](decisions/0051-bunty-browser-extension.md) |
| Testing | Vitest 5 (Playwright when the first end-to-end flow exists) | ADR 0003, ADR 0013 |
| Hosting | Vercel + Supabase | ADR 0003 |

## How we add new tech

The founder delegated stack choices to be made **along the way**. So:

1. Add a library, service or tool only when a feature actually needs it.
2. Prefer: TypeScript-native, actively maintained, free tier, and small enough for a small team to run.
3. Anything beyond a tiny utility gets an ADR (options considered, why this one) and a row in the table above.
4. Removing or replacing tech also gets an ADR that supersedes the original.

## Local setup

See [05-workflows.md](05-workflows.md#first-time-setup). Environment variables, Supabase local dev and Claude API credentials (`ant auth login` or `ANTHROPIC_API_KEY`) get added there when those pieces arrive.

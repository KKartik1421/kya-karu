# 0039 — A page for every guide on the website

**Status:** Accepted
**Date:** 2026-12-20
**Deciders:** Founder (what each page says), Claude (structure, route)

## Context

The founder wants "Meet the squad" to work like an about page for each mascot: click Bunty and see everything about him: what he is, that he's an agent, how he's built ("trained"), what he can do, how he helps a normal student, and what he can and can't access.

## Options considered

1. **A pop-up sheet over the homepage.** Quick, but can't be shared as a link, and long content in a sheet is cramped on phones.
2. **One page per guide at `/guides/<id>`** *(chosen)*. Shareable ("send your friend Bunty's page"), room for the full story, built ahead of time from the registry so it's fast.
3. `/squad/<id>`: rejected because `/squad` is already the app's squad hub; mixing the website and the app under one path would confuse both.

## Decision

- `app/(site)/guides/[guide]/page.tsx`, one page per guide (Sheru plus every guide in the registry), built ahead of time; unknown names are a 404.
- Sections: hero (badge, guide, their line, try / arrives-in), 01 Who is X, 02 How X is built (three layers: our code does the maths, everyday phrases, a ready-made AI for the rest; "the AI is the ears, our code is the brain"), 03 What X can do (registry highlights with the card pictures), 04 A normal day with X, 05 What X can and can't see, 06 Things to say (when X has phrases), then previous / next guide.
- The words live in `apps/web/lib/guide-profiles.ts`; names, phases and highlights come from the registry. Guides that aren't live say "will" and "(the plan)".
- Every squad card and the footer's squad links open these pages. The pages are saved for offline use like the rest of the site.
- The "can / can't see" lists must match the code and `docs/agents/<guide>.md`; when a guide's access changes, its page changes in the same commit.

## Consequences

- Adding a guide means adding a profile entry (the add-a-feature checklist says so); without one the page is a 404.
- The footer is now a shared component (`components/site/site-footer.tsx`).

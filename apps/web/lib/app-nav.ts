/**
 * How moving around the app adds to the browser's history (ADR 0059), so Back steps up a level
 * instead of rewinding every page:
 *
 *   level 0: the homepage and the app's top tabs (/, /home, /ask, /squad, /me)
 *   level 1: a guide's main page (a registry route, e.g. /attendance) and other single pages
 *   level 2: anything inside a guide (/attendance/graph, /attendance/setup/semester …)
 *
 * Going deeper adds a page; moving sideways replaces the current one; going up returns to the
 * page below when it is the one you're heading to (a real "back"), otherwise replaces.
 * So from any screen inside Bunty, Back lands on Bunty's main page, and from there on home.
 */
import { visibleFeatures } from '@kyakaru/core';

const TOP = new Set(['/', '/home', '/ask', '/squad', '/me']);

export type NavKind = 'push' | 'replace' | 'back';

export function featureRoots(): string[] {
  return visibleFeatures().map((f) => f.route);
}

export function navLevel(path: string, roots: readonly string[] = featureRoots()): 0 | 1 | 2 {
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  if (TOP.has(p)) return 0;
  if (roots.includes(p)) return 1;
  if (roots.some((r) => p.startsWith(`${r}/`))) return 2;
  return 1;
}

/**
 * What a link from `from` to `to` should do to history. `below` is the page under the current
 * one in this tab's history, if known.
 */
export function navKind(from: string, to: string, below: string | undefined, roots: readonly string[] = featureRoots()): NavKind {
  if (from === to) return 'replace';
  const a = navLevel(from, roots);
  const b = navLevel(to, roots);
  if (b > a) return 'push';
  if (b < a) return below === to ? 'back' : 'replace';
  // Same level: inside one guide, or between top tabs, just swap the page.
  return 'replace';
}

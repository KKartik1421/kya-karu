import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHERU, visibleFeatures } from '@kyakaru/core';
import { offlinePages } from './offline-pages';

/** Every page.tsx under app/, as its URL (route groups like (features) dropped). */
function appRoutes(dir: string, root = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return appRoutes(path, root);
    if (name !== 'page.tsx') return [];
    const parts = relative(root, dir).split(sep).filter((p) => p && !p.startsWith('('));
    return [`/${parts.join('/')}`];
  });
}

describe('offline pages (ADR 0032)', () => {
  it('saves every screen of the app', () => {
    // Dynamic pages expand to one URL per value: /guides/[guide] → every guide in the squad.
    const guides = [SHERU, ...visibleFeatures().map((f) => f.guide)].map((g) => g.id);
    const routes = appRoutes(join(__dirname, '..', 'app')).flatMap((r) => (r === '/guides/[guide]' ? guides.map((g) => `/guides/${g}`) : [r]));
    expect(routes.length).toBeGreaterThan(10);
    expect(new Set(offlinePages())).toEqual(new Set(routes));
  });
});

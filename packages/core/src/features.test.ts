import { describe, expect, it } from 'vitest';
import { FEATURES, SHERU, getFeature, isOpenable, squad, visibleFeatures, type Feature } from './features';

describe('feature registry', () => {
  it('has unique ids, routes and guides', () => {
    const unique = (xs: string[]) => new Set(xs).size === xs.length;
    expect(unique(FEATURES.map((f) => f.id))).toBe(true);
    expect(unique(FEATURES.map((f) => f.route))).toBe(true);
    expect(unique([SHERU.id, ...FEATURES.map((f) => f.guide.id)])).toBe(true);
  });

  it('uses lowercase ids that match their route', () => {
    for (const f of FEATURES) {
      expect(f.id).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(f.route).toBe(`/${f.id}`);
    }
  });

  it('has attendance as the Phase 1 feature, guided by Bunty', () => {
    const attendance = getFeature('attendance');
    expect(attendance.phase).toBe(1);
    expect(attendance.guide.name).toBe('Bunty');
    expect(isOpenable(attendance)).toBe(true);
  });

  it('hides features switched off, without anything else changing', () => {
    const withOff: Feature[] = [...FEATURES, { ...FEATURES[0], id: 'hidden', route: '/hidden', status: 'off' }];
    expect(visibleFeatures(withOff).map((f) => f.id)).not.toContain('hidden');
    expect(visibleFeatures(withOff)).toHaveLength(FEATURES.length);
  });

  it('puts Sheru first in the squad', () => {
    const s = squad();
    expect(s[0]).toBe(SHERU);
    expect(s).toHaveLength(FEATURES.length + 1);
  });
});

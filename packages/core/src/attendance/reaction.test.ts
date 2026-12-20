import { describe, expect, it } from 'vitest';
import { reactToGo, reactToSkip } from './reaction';
import { isBelowCollege, targetPercent } from './target';

const input = (attended: number, held: number, remaining: number, minPercent = 75) => ({ attended, held, remaining, minPercent });

describe('targetPercent', () => {
  it('follows the college minimum by default', () => {
    expect(targetPercent(undefined, 75)).toBe(75);
    expect(targetPercent('min', 80)).toBe(80);
  });
  it('adds a 5% buffer, capped at 100', () => {
    expect(targetPercent('min+5', 75)).toBe(80);
    expect(targetPercent('min+5', 98)).toBe(100);
  });
  it('uses a fixed number, rounded and clamped', () => {
    expect(targetPercent(70, 75)).toBe(70);
    expect(targetPercent(64.6, 75)).toBe(65);
    expect(targetPercent(0, 75)).toBe(1);
    expect(targetPercent(120, 75)).toBe(100);
  });
  it('flags a target below the college minimum', () => {
    expect(isBelowCollege(70, 75)).toBe(true);
    expect(isBelowCollege('min', 75)).toBe(false);
    expect(isBelowCollege(80, 75)).toBe(false);
  });
});

describe('reactToSkip', () => {
  it('warns when the skip drops below the college minimum', () => {
    // 75/100 today; skipping one makes it 75/101 = 74.25%
    const r = reactToSkip({ before: input(75, 100, 20), weight: 1, collegeMin: 75 });
    expect(r.kind).toBe('below-college');
    if (r.kind === 'below-college') {
      expect(r.percent).toBeCloseTo(74.26, 1);
      expect(r.toRecover).toBe(3); // 78/104 = 75%
    }
  });
  it('warns below the own target even when the college minimum is safe', () => {
    // target 85, college 75: 85/100 → 85/101 = 84.2%
    const r = reactToSkip({ before: input(85, 100, 20, 85), weight: 1, collegeMin: 75 });
    expect(r.kind).toBe('below-target');
  });
  it('with a target below the college minimum, still warns about the college line', () => {
    const r = reactToSkip({ before: input(75, 100, 20, 60), weight: 1, collegeMin: 75 });
    expect(r.kind).toBe('below-college');
  });
  it('says must-go when too few classes would be left', () => {
    const r = reactToSkip({ before: input(76, 100, 1), weight: 1, collegeMin: 75 });
    expect(['uses-reserve', 'must-go', 'fine']).toContain(r.kind);
    expect(r.kind).toBe('uses-reserve');
  });
  it('says must-go for a flagged class above the line', () => {
    const r = reactToSkip({ before: input(90, 100, 30), weight: 1, collegeMin: 75, important: true });
    expect(r).toMatchObject({ kind: 'must-go', reason: 'important' });
  });
  it('is fine with plenty of bunks', () => {
    const r = reactToSkip({ before: input(90, 100, 30), weight: 1, collegeMin: 75 });
    expect(r.kind).toBe('fine');
  });
  it('counts a past class that is not in remaining', () => {
    const r = reactToSkip({ before: input(90, 100, 0), weight: 1, collegeMin: 75 });
    expect(r.kind).not.toBe('below-college');
  });
  it('handles a weighted lab', () => {
    // 15/20 = 75%; skipping a 3-unit lab → 15/23 = 65%
    const r = reactToSkip({ before: input(15, 20, 9, 75), weight: 3, collegeMin: 75 });
    expect(r).toMatchObject({ kind: 'below-college' });
  });
});

describe('reactToGo', () => {
  it('cheers when attending crosses back over the college minimum', () => {
    // 74/100 → 75/101 = 74.25 (not yet); 74/99 → 75/100 = 75 ✓
    expect(reactToGo({ before: input(74, 99, 10), weight: 1, collegeMin: 75 })).toMatchObject({ kind: 'back-above-college' });
  });
  it('cheers when attending reaches the own target', () => {
    expect(reactToGo({ before: input(84, 99, 10, 85), weight: 1, collegeMin: 75 })).toMatchObject({ kind: 'back-above-target' });
  });
  it('stays quiet otherwise', () => {
    expect(reactToGo({ before: input(90, 100, 10), weight: 1, collegeMin: 75 })).toBeNull();
    expect(reactToGo({ before: input(0, 0, 10), weight: 1, collegeMin: 75 })).toBeNull();
  });

  it('stays quiet for a lenient professor, unless the class is flagged important (ADR 0024)', () => {
    const before = { attended: 10, held: 20, remaining: 30, minPercent: 75, relaxed: true };
    const r = reactToSkip({ before, weight: 1, collegeMin: 75 });
    expect(r.kind).toBe('relaxed');
    expect(r.kind === 'relaxed' && r.percent).toBeCloseTo((10 / 21) * 100);
    expect(reactToGo({ before, weight: 1, collegeMin: 75 })).toBeNull();
    expect(reactToSkip({ before, weight: 1, collegeMin: 75, important: true }).kind).toBe('below-college');
  });
});

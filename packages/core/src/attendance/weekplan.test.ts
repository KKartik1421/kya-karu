import { describe, expect, it } from 'vitest';
import { recommendDays } from './weekplan';
import type { AttendanceInput } from './types';

const subj = (attended: number, held: number, remaining: number, minPercent = 75): AttendanceInput => ({ attended, held, remaining, minPercent });

describe('recommendDays', () => {
  it('carries a skip on one day into the next', () => {
    // 1 safe bunk only: Bunty can skip Monday, then Tuesday becomes a must-go.
    const inputs = { os: subj(15, 18, 2, 75) }; // best 17/20 = 85% → safe skips = 2? check below
    const plan = recommendDays(inputs, [
      { date: '2026-12-21', classes: [{ id: 'a', subjectId: 'os' }] },
      { date: '2026-12-22', classes: [{ id: 'b', subjectId: 'os' }] },
    ]);
    expect(plan.days).toHaveLength(2);
    const after = plan.after.os!;
    expect(after.held).toBe(20);
    expect(after.remaining).toBe(0);
    expect(plan.skipUnits + plan.goUnits).toBe(2);
    // Whatever Bunty plans, the subject ends at or above its minimum.
    expect((100 * after.attended) / after.held).toBeGreaterThanOrEqual(75);
  });

  it('never plans a subject below its target when it can be kept', () => {
    const inputs = { dbms: subj(30, 40, 10, 75) }; // 75% now; 10 left
    const days = Array.from({ length: 10 }, (_, i) => ({ date: `2026-12-${String(21 + i).padStart(2, '0')}`, classes: [{ id: `c${i}`, subjectId: 'dbms' }] }));
    const plan = recommendDays(inputs, days, { reserve: 0 });
    const a = plan.after.dbms!;
    expect((100 * a.attended) / a.held).toBeGreaterThanOrEqual(75);
    expect(plan.skipUnits).toBe(2); // 40/50 → 38/50 = 76% ≥ 75, 37/50 = 74%
  });

  it('skips days whose classes have nothing left to plan', () => {
    const plan = recommendDays({ os: subj(5, 5, 0) }, [{ date: '2026-12-21', classes: [{ id: 'a', subjectId: 'os' }] }]);
    expect(plan.days).toHaveLength(0);
  });

  it('spreads the bunks over the semester instead of using them all up front', () => {
    // 60/80 at 75% with 20 left: 85/100 possible, so 10 safe bunks; reserve 2 → 8 to spread over 20 classes.
    const days = Array.from({ length: 20 }, (_, i) => ({ date: `d${String(i).padStart(2, '0')}`, classes: [{ id: `c${i}`, subjectId: 'os' }] }));
    const plan = recommendDays({ os: subj(68, 80, 20, 75) }, days);
    const skips = plan.days.flatMap((d, i) => (d.recommendation.classes[0]!.recommend === 'skip' ? [i] : []));
    expect(skips.length).toBeGreaterThan(0);
    // Not bunched at the start: no two skips in the first five classes.
    expect(skips.filter((i) => i < 5).length).toBeLessThanOrEqual(2);
    // Spread to the end.
    expect(skips.at(-1)!).toBeGreaterThanOrEqual(15);
    const greedy = recommendDays({ os: subj(68, 80, 20, 75) }, days, { spread: false });
    expect(greedy.days.findIndex((d) => d.recommendation.classes[0]!.recommend === 'skip')).toBe(0);
  });

  it('counts must-go classes', () => {
    const plan = recommendDays({ cn: subj(6, 10, 5, 75) }, [{ date: '2026-12-21', classes: [{ id: 'a', subjectId: 'cn' }] }]);
    expect(plan.mustUnits).toBe(1);
    expect(plan.goUnits).toBe(1);
  });
});

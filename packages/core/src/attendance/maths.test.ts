import { describe, expect, it } from 'vitest';
import {
  afterAttending,
  afterSkipping,
  classesToRecover,
  isRecoverable,
  meetsMinimum,
  percent,
  safeSkips,
  suggest,
  summarise,
  tally,
} from './maths';
import type { AttendanceInput } from './types';

const input = (attended: number, held: number, remaining: number, minPercent = 75): AttendanceInput => ({
  attended,
  held,
  remaining,
  minPercent,
});

describe('percent and meetsMinimum', () => {
  it('returns null before any class is held', () => {
    expect(percent(0, 0)).toBeNull();
    expect(meetsMinimum(0, 0, 75)).toBe(true);
  });

  it('counts exactly the minimum as meeting it (no floating-point off-by-one)', () => {
    expect(meetsMinimum(3, 4, 75)).toBe(true); // 75%
    expect(meetsMinimum(3, 5, 60)).toBe(true); // 60%
    expect(meetsMinimum(60, 80, 75)).toBe(true);
    expect(meetsMinimum(29, 39, 75)).toBe(false); // 74.36%
    // 0.7 * 10 = 7.000000000000001 in floats; integers get it right.
    expect(meetsMinimum(7, 10, 70)).toBe(true);
  });
});

describe('safeSkips', () => {
  it('worked example: 30/36 attended, 24 left, 75% minimum', () => {
    // End if all attended: 54/60. Need 45/60. Can miss 9.
    expect(safeSkips(input(30, 36, 24))).toBe(9);
  });

  it('is 0 when the student is already behind and cannot afford any skip', () => {
    expect(safeSkips(input(10, 20, 10))).toBe(0);
  });

  it('is the whole remainder at a 0% minimum', () => {
    expect(safeSkips(input(0, 5, 7, 0))).toBe(7);
  });

  it('is 0 at a 100% minimum', () => {
    expect(safeSkips(input(5, 5, 10, 100))).toBe(0);
  });

  it('handles semester start (nothing held)', () => {
    // 40 classes, 75%: need 30, can miss 10.
    expect(safeSkips(input(0, 0, 40))).toBe(10);
  });
});

describe('classesToRecover', () => {
  it('is 0 when at or above the minimum', () => {
    expect(classesToRecover(input(3, 4, 0))).toBe(0);
  });

  it('worked example: 10/20 at 75% needs 20 in a row', () => {
    // (10+20)/(20+20) = 30/40 = 75%
    expect(classesToRecover(input(10, 20, 30))).toBe(20);
  });

  it('is null when the minimum is 100% and a class was missed', () => {
    expect(classesToRecover(input(4, 5, 10, 100))).toBeNull();
  });
});

describe('formulas match a step-by-step simulation', () => {
  // Brute force: try every possible number of skips / attended classes.
  const bruteSafeSkips = ({ attended: a, held: h, remaining: r, minPercent: m }: AttendanceInput) => {
    let best = 0;
    for (let s = 0; s <= r; s++) if (meetsMinimum(a + r - s, h + r, m)) best = s;
    return best;
  };
  const bruteRecover = ({ attended: a, held: h, minPercent: m }: AttendanceInput) => {
    for (let k = 0; k <= 10_000; k++) if (meetsMinimum(a + k, h + k, m)) return k;
    return null;
  };

  const cases: AttendanceInput[] = [];
  for (const m of [0, 50, 60, 65, 70, 75, 80, 85, 90, 99, 100]) {
    for (let h = 0; h <= 24; h += 3) {
      for (let a = 0; a <= h; a++) {
        for (const r of [0, 1, 2, 5, 13, 30]) cases.push(input(a, h, r, m));
      }
    }
  }

  it(`safeSkips over ${cases.length} cases`, () => {
    for (const c of cases) expect(safeSkips(c), JSON.stringify(c)).toBe(bruteSafeSkips(c));
  });

  it(`classesToRecover over ${cases.length} cases`, () => {
    for (const c of cases) expect(classesToRecover(c), JSON.stringify(c)).toBe(bruteRecover(c));
  });

  it('recoverable exactly when attending everything reaches the minimum', () => {
    for (const c of cases) {
      const end = afterAttending(c, c.remaining);
      expect(isRecoverable(c), JSON.stringify(c)).toBe(meetsMinimum(end.attended, end.held, c.minPercent));
    }
  });

  it('skipping exactly safeSkips is fine, one more is not (when recoverable)', () => {
    for (const c of cases) {
      if (!isRecoverable(c)) continue;
      const s = safeSkips(c);
      const end = afterAttending(afterSkipping(c, s), c.remaining - s);
      expect(meetsMinimum(end.attended, end.held, c.minPercent)).toBe(true);
      if (s < c.remaining) {
        const over = afterAttending(afterSkipping(c, s + 1), c.remaining - s - 1);
        expect(meetsMinimum(over.attended, over.held, c.minPercent)).toBe(false);
      }
    }
  });
});

describe('summarise', () => {
  it('returns every number for the Today screen', () => {
    expect(summarise(input(30, 36, 24))).toEqual({
      percent: (100 * 30) / 36,
      meetsMinimum: true,
      bestPossiblePercent: 90,
      safeSkips: 9,
      classesToRecover: 0,
      recoverable: true,
    });
  });

  it('flags a lost cause', () => {
    const s = summarise(input(2, 20, 4));
    expect(s.recoverable).toBe(false);
    expect(s.safeSkips).toBe(0);
    expect(s.classesToRecover).toBe(52); // more than remain: can't get there this semester
  });

  it('rejects impossible input', () => {
    expect(() => summarise(input(5, 4, 0))).toThrow(RangeError);
    expect(() => summarise(input(-1, 4, 0))).toThrow(RangeError);
    expect(() => summarise(input(1, 4, 0, 101))).toThrow(RangeError);
    expect(() => summarise(input(1.5, 4, 0))).toThrow(RangeError);
  });
});

describe('afterSkipping / afterAttending', () => {
  it('moves units from remaining into held (and attended)', () => {
    expect(afterSkipping(input(30, 36, 24), 3)).toEqual(input(30, 39, 21));
    expect(afterAttending(input(30, 36, 24), 3)).toEqual(input(33, 39, 21));
  });

  it('refuses to use more units than remain', () => {
    expect(() => afterSkipping(input(1, 1, 2), 3)).toThrow(RangeError);
  });
});

describe('tally', () => {
  it('counts weights and ignores cancelled and unmarked sessions', () => {
    expect(
      tally([
        { status: 'attended' },
        { status: 'attended', weight: 3 }, // 3-hour lab
        { status: 'missed' },
        { status: 'missed', extra: true },
        { status: 'cancelled' },
        { status: 'unmarked' },
      ]),
    ).toEqual({ attended: 4, held: 6 });
  });

  it('applies the excused policy', () => {
    const sessions = [{ status: 'attended' as const }, { status: 'excused' as const, weight: 2 }];
    expect(tally(sessions)).toEqual({ attended: 1, held: 1 });
    expect(tally(sessions, 'excluded')).toEqual({ attended: 1, held: 1 });
    expect(tally(sessions, 'attended')).toEqual({ attended: 3, held: 3 });
    expect(tally(sessions, 'missed')).toEqual({ attended: 1, held: 3 });
  });

  it('rejects bad weights', () => {
    expect(() => tally([{ status: 'attended', weight: 0 }])).toThrow(RangeError);
    expect(() => tally([{ status: 'attended', weight: 1.5 }])).toThrow(RangeError);
  });
});

describe('suggest', () => {
  it('can-skip with a comfortable buffer', () => {
    expect(suggest(input(30, 36, 24))).toEqual({ verdict: 'can-skip', reason: 'comfortable', safeSkipsAfterSkip: 8 });
  });

  it('your-call when the skip eats into the reserve', () => {
    // Best 33/40, need 30 → 3 safe skips; after this skip 2 are left... with a reserve of 3 that dips in.
    const c = input(27, 34, 6);
    expect(safeSkips(c)).toBe(3);
    expect(suggest(c, { reserve: 3 })).toEqual({ verdict: 'your-call', reason: 'uses-reserve', safeSkipsAfterSkip: 2 });
    expect(suggest(c, { reserve: 2 })).toMatchObject({ verdict: 'can-skip' });
  });

  it('never offers more skips than there are classes left', () => {
    // 30/30 with 2 left: the uncapped formula would say 8.
    expect(safeSkips(input(30, 30, 2))).toBe(2);
    expect(safeSkips(input(1, 3, 0, 0))).toBe(0);
  });

  it('must-go when no safe skips are left', () => {
    // 33/43 at best: only 32.25 needed, so not even one whole skip is spare.
    expect(safeSkips(input(30, 40, 3))).toBe(0);
    expect(suggest(input(30, 40, 3))).toMatchObject({ verdict: 'must-go', reason: 'no-safe-skips' });
  });

  it('must-go when below the minimum right now, even if skips exist for later', () => {
    // 7/10 = 70% now, but 40 classes left: plenty of safe skips by semester end.
    const c = input(7, 10, 40);
    expect(safeSkips(c)).toBeGreaterThan(0);
    expect(suggest(c)).toMatchObject({ verdict: 'must-go', reason: 'below-minimum' });
  });

  it('must-go when flagged important', () => {
    expect(suggest(input(30, 36, 24), { important: true })).toMatchObject({ verdict: 'must-go', reason: 'important' });
  });

  it('accounts for weighted classes (a 3-unit lab costs 3 skips)', () => {
    // safeSkips = 3; a 3-unit lab leaves 0, which is below the reserve of 2.
    const c = input(35, 44, 4); // best 39/48, need 36 → 3 safe skips
    expect(safeSkips(c)).toBe(3);
    expect(suggest(c, { weight: 3 })).toMatchObject({ verdict: 'your-call', safeSkipsAfterSkip: 0 });
    expect(suggest(c, { weight: 4 })).toMatchObject({ verdict: 'must-go', safeSkipsAfterSkip: -1 });
  });
});

import { describe, expect, it } from 'vitest';
import type { PlannedSession } from '../calendar/types';
import { sessionKey, type Marks } from './records';
import { attendanceTrend, paceFor, projectFinal, weekStartOf, weeklyRates } from './trend';

const s = (date: string, slotId: string, subjectId: string, weight = 1): PlannedSession => ({
  date,
  slotId,
  subjectId,
  start: '09:00',
  end: '10:00',
  weight,
});

// Mon 4 Jan 2027 – Tue 12 Jan 2027
const SESSIONS = [
  s('2027-01-04', 'a', 'dbms'),
  s('2027-01-04', 'b', 'os'),
  s('2027-01-05', 'a', 'dbms'),
  s('2027-01-06', 'lab', 'lab', 3),
  s('2027-01-11', 'a', 'dbms'),
  s('2027-01-12', 'b', 'os'),
];
const MARKS: Marks = {
  [sessionKey('2027-01-04', 'a')]: 'attended',
  [sessionKey('2027-01-04', 'b')]: 'missed',
  [sessionKey('2027-01-05', 'a')]: 'cancelled',
  [sessionKey('2027-01-06', 'lab')]: 'attended',
  [sessionKey('2027-01-11', 'a')]: 'missed',
};
const RULES = [
  { subjectId: 'dbms', minPercent: 75 },
  { subjectId: 'os', minPercent: 75 },
  { subjectId: 'lab', minPercent: 80 },
];

describe('attendanceTrend', () => {
  it('gives the running % on each day a class counted, skipping cancelled and future days', () => {
    const t = attendanceTrend(SESSIONS, MARKS, RULES, '2027-01-11');
    expect(t.overall.map((p) => [p.date, p.attended, p.held])).toEqual([
      ['2027-01-04', 1, 2],
      ['2027-01-06', 4, 5],
      ['2027-01-11', 4, 6],
    ]);
    expect(t.overall[1]!.percent).toBe(80);
    expect(t.bySubject.dbms!.map((p) => p.percent)).toEqual([100, 50]);
    expect(t.bySubject.os!.map((p) => p.percent)).toEqual([0]);
  });

  it('starts from the mid-semester baseline', () => {
    const t = attendanceTrend(SESSIONS, MARKS, [{ subjectId: 'dbms', minPercent: 75, baseline: { attended: 9, held: 10, asOf: '2027-01-06' } }], '2027-01-12');
    expect(t.bySubject.dbms!.map((p) => [p.attended, p.held])).toEqual([[9, 11]]);
  });
});

describe('weeklyRates', () => {
  it('buckets by Monday, counting lab weight', () => {
    expect(weekStartOf('2027-01-10')).toBe('2027-01-04'); // Sunday → its Monday
    const w = weeklyRates(SESSIONS, MARKS, '2027-01-04', '2027-01-17');
    expect(w).toEqual([
      { weekStart: '2027-01-04', attended: 4, held: 5, rate: 80 },
      { weekStart: '2027-01-11', attended: 0, held: 1, rate: 0 },
    ]);
  });

  it('filters to one subject and leaves empty weeks as null', () => {
    const w = weeklyRates(SESSIONS, MARKS, '2027-01-04', '2027-01-24', { subjectId: 'os' });
    expect(w.map((x) => x.rate)).toEqual([0, null, null]);
  });
});

describe('paceFor', () => {
  it('works out what share of the remaining classes to attend', () => {
    // 30/40 with 20 left, aiming 75%: need 45 of 60 → 15 of 20 → 75%.
    expect(paceFor({ attended: 30, held: 40, remaining: 20, minPercent: 75 }, 75)).toEqual({ mustAttend: 15, requiredRate: 75, reachable: true });
    // Aiming 85%: need 51 → 21 of 20 → impossible.
    expect(paceFor({ attended: 30, held: 40, remaining: 20, minPercent: 75 }, 85)).toMatchObject({ mustAttend: 21, reachable: false });
    // Already safe whatever happens.
    expect(paceFor({ attended: 40, held: 40, remaining: 2, minPercent: 75 }, 75)).toEqual({ mustAttend: 0, requiredRate: 0, reachable: true });
    expect(paceFor({ attended: 3, held: 4, remaining: 0, minPercent: 75 }, 75).requiredRate).toBeNull();
  });

  it('agrees with brute force', () => {
    for (let h = 0; h <= 12; h++)
      for (let a = 0; a <= h; a++)
        for (let r = 0; r <= 8; r++)
          for (const t of [60, 75, 85, 100]) {
            const { mustAttend } = paceFor({ attended: a, held: h, remaining: r, minPercent: t }, t);
            let x = 0;
            while (100 * (a + x) < t * (h + r)) x++;
            expect(mustAttend).toBe(x);
          }
  });
});

describe('projectFinal', () => {
  it('projects the end-of-semester % at a steady rate', () => {
    expect(projectFinal({ attended: 30, held: 40, remaining: 20, minPercent: 75 }, 50)).toBeCloseTo(66.67, 1);
    expect(projectFinal({ attended: 30, held: 40, remaining: 20, minPercent: 75 }, 100)).toBeCloseTo(83.33, 1);
    expect(projectFinal({ attended: 0, held: 0, remaining: 0, minPercent: 75 }, 100)).toBeNull();
  });
});

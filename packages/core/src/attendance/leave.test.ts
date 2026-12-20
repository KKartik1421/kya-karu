import { describe, expect, it } from 'vitest';
import type { PlannedSession } from '../calendar/types';
import { bestDaysOff, leaveImpact, leaveSessions, withPlannedLeave } from './leave';
import { summarise } from './maths';
import type { AttendanceInput } from './types';

const s = (date: string, subjectId: string, slotId = `${subjectId}-${date}`, weight = 1): PlannedSession => ({
  date,
  slotId,
  subjectId,
  start: '09:00',
  end: '10:00',
  weight,
});

// Mon 4 – Fri 8 Oct 2027: DBMS every day, OS Mon/Wed/Fri, Lab on Tue (×1).
const week: PlannedSession[] = [
  s('2027-10-04', 'dbms'), s('2027-10-04', 'os'),
  s('2027-10-05', 'dbms'), s('2027-10-05', 'lab'),
  s('2027-10-06', 'dbms'), s('2027-10-06', 'os'),
  s('2027-10-07', 'dbms'),
  s('2027-10-08', 'dbms'), s('2027-10-08', 'os'),
];

const inp = (attended: number, held: number, remaining: number, extra: Partial<AttendanceInput> = {}): AttendanceInput => ({
  attended, held, remaining, minPercent: 75, ...extra,
});

describe('leaveSessions', () => {
  it('keeps only unmarked classes inside the range, from today on', () => {
    const marks = { [`2027-10-06|dbms-2027-10-06`]: 'attended' as const };
    const got = leaveSessions(week, marks, { from: '2027-10-04', to: '2027-10-07' }, '2027-10-05');
    expect(got.map((x) => x.slotId)).toEqual(['dbms-2027-10-05', 'lab-2027-10-05', 'os-2027-10-06', 'dbms-2027-10-07']);
  });
});

describe('leaveImpact', () => {
  it('counts each subject, works out the after numbers and flags the subject that goes red', () => {
    const inputs = {
      dbms: inp(34, 36, 20), // safe skips: floor((100·54 − 75·56)/100) = 12
      os: inp(15, 20, 10), // floor((2500 − 2250)/100) = 2
      lab: inp(5, 5, 5), // 10 units
    };
    const missed = leaveSessions(week, {}, { from: '2027-10-04', to: '2027-10-08' }, '2027-10-04');
    const r = leaveImpact(inputs, missed);
    expect(r.days).toHaveLength(5);
    expect(r.classes).toBe(9);
    const by = Object.fromEntries(r.subjects.map((x) => [x.subjectId, x]));
    expect(by.dbms!.units).toBe(5);
    expect(by.dbms!.after.safeSkips).toBe(7);
    expect(by.dbms!.status).toBe('safe');
    expect(by.os!.units).toBe(3);
    expect(by.os!.status).toBe('danger'); // 3 > 2 safe skips
    expect(by.os!.after.recoverable).toBe(false);
    expect(r.subjects[0]!.subjectId).toBe('os'); // worst first
    expect(r.verdict).toBe('risky');
    expect(r.overallAfter.percent).toBeCloseTo((100 * 54) / 70);
  });

  it('says careful when a subject stays safe but loses its emergency bunks', () => {
    const r = leaveImpact({ os: inp(16, 20, 4) }, [s('2027-10-04', 'os')]); // 16/21 ≈ 76%, 2 → 1 safe skip
    expect(r.subjects[0]!.status).toBe('reserve');
    expect(r.verdict).toBe('careful');
  });

  it('flags a subject that is under the target when the student is back, even if it can recover', () => {
    // 15/20 = 75%; missing 2 → 15/22 ≈ 68%, but 30 classes are left to make it up.
    const r = leaveImpact({ os: inp(15, 20, 30) }, [s('2027-10-04', 'os'), s('2027-10-06', 'os')]);
    expect(r.subjects[0]!.after.recoverable).toBe(true);
    expect(r.subjects[0]!.status).toBe('below');
    expect(r.verdict).toBe('careful');
  });

  it('never worries about a lenient professor', () => {
    const r = leaveImpact({ os: inp(0, 10, 3, { relaxed: true }) }, [s('2027-10-04', 'os'), s('2027-10-06', 'os')]);
    expect(r.subjects[0]!.status).toBe('relaxed');
    expect(r.verdict).toBe('go');
  });

  it('a leave with no classes changes nothing', () => {
    const r = leaveImpact({ dbms: inp(30, 36, 20) }, []);
    expect(r.classes).toBe(0);
    expect(r.verdict).toBe('go');
    expect(r.overallAfter).toEqual(r.overallBefore);
  });
});

describe('bestDaysOff', () => {
  it('takes the lightest days first and stops before any subject loses its reserve', () => {
    const inputs = { dbms: inp(30, 36, 20), os: inp(15, 20, 10), lab: inp(10, 10, 5) }; // lab: 3 safe skips
    const r = bestDaysOff(inputs, week, {}, { from: '2027-10-04', to: '2027-10-08' }, '2027-10-04');
    // OS has 2 safe skips and must keep 2: no OS day fits. Thu (DBMS only) and Tue (DBMS + lab) do.
    expect(r.dates).toEqual(['2027-10-05', '2027-10-07']);
    expect(r.classDays).toBe(5);
    expect(r.impact.verdict).toBe('go');
    for (const x of r.impact.subjects) expect(x.after.safeSkips).toBeGreaterThanOrEqual(2);
  });

  it('suggests nothing when every subject is tight', () => {
    const r = bestDaysOff({ dbms: inp(24, 36, 20), os: inp(15, 20, 10), lab: inp(5, 5, 5) }, week, {}, { from: '2027-10-04', to: '2027-10-08' }, '2027-10-04');
    expect(r.dates).toEqual([]);
  });
});

describe('withPlannedLeave', () => {
  it('counts a saved trip as bunked, so safe bunks plan around it', () => {
    const inputs = { dbms: inp(30, 36, 20) };
    const after = withPlannedLeave(inputs, [s('2027-10-04', 'dbms'), s('2027-10-05', 'dbms')]);
    expect(summarise(after.dbms!).safeSkips).toBe(summarise(inputs.dbms).safeSkips - 2);
  });

  it('never skips more than what is left', () => {
    const after = withPlannedLeave({ os: inp(5, 5, 1) }, [s('2027-10-04', 'os'), s('2027-10-06', 'os')]);
    expect(after.os!.remaining).toBe(0);
  });
});

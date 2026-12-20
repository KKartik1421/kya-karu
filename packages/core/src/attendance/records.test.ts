import { describe, expect, it } from 'vitest';
import type { PlannedSession } from '../calendar/types';
import { attendanceInputs, overallInput, sessionKey, unmarkedPast, type Marks } from './records';

const s = (date: string, slotId: string, subjectId: string, weight = 1): PlannedSession => ({
  date,
  slotId,
  subjectId,
  start: '09:00',
  end: '10:00',
  weight,
});

const SESSIONS = [
  s('2027-01-04', 'dbms-mon', 'dbms'),
  s('2027-01-05', 'dbms-tue', 'dbms'),
  s('2027-01-06', 'dbms-mon', 'dbms'),
  s('2027-01-07', 'lab', 'lab', 3),
  s('2027-01-11', 'dbms-mon', 'dbms'),
  s('2027-01-12', 'dbms-tue', 'dbms'),
  s('2027-01-14', 'lab', 'lab', 3),
];

describe('attendanceInputs', () => {
  const marks: Marks = {
    [sessionKey('2027-01-04', 'dbms-mon')]: 'attended',
    [sessionKey('2027-01-05', 'dbms-tue')]: 'missed',
    [sessionKey('2027-01-06', 'dbms-mon')]: 'cancelled',
    [sessionKey('2027-01-07', 'lab')]: 'attended',
  };

  it('counts marks, skips cancelled, and puts unmarked future classes in R', () => {
    const inputs = attendanceInputs(SESSIONS, marks, [{ subjectId: 'dbms', minPercent: 75 }, { subjectId: 'lab', minPercent: 80 }], '2027-01-11');
    expect(inputs.dbms).toEqual({ attended: 1, held: 2, remaining: 2, minPercent: 75 });
    expect(inputs.lab).toEqual({ attended: 3, held: 3, remaining: 3, minPercent: 80 });
  });

  it("keeps today's unmarked classes in R until they are marked", () => {
    const today = '2027-01-11';
    const before = attendanceInputs(SESSIONS, marks, [{ subjectId: 'dbms', minPercent: 75 }], today).dbms!;
    const after = attendanceInputs(SESSIONS, { ...marks, [sessionKey(today, 'dbms-mon')]: 'attended' }, [{ subjectId: 'dbms', minPercent: 75 }], today).dbms!;
    expect(before.remaining - after.remaining).toBe(1);
    expect(after.attended - before.attended).toBe(1);
  });

  it('starts from the portal numbers when joining mid-semester, ignoring earlier sessions', () => {
    const inputs = attendanceInputs(
      SESSIONS,
      marks,
      [{ subjectId: 'dbms', minPercent: 75, baseline: { attended: 20, held: 24, asOf: '2027-01-11' } }],
      '2027-01-11',
    );
    expect(inputs.dbms).toEqual({ attended: 20, held: 24, remaining: 2, minPercent: 75 });
  });

  it('applies the excused policy', () => {
    const m: Marks = { [sessionKey('2027-01-04', 'dbms-mon')]: 'excused' };
    const rule = [{ subjectId: 'dbms', minPercent: 75 }];
    expect(attendanceInputs(SESSIONS, m, rule, '2027-01-04', 'excluded').dbms).toMatchObject({ attended: 0, held: 0 });
    expect(attendanceInputs(SESSIONS, m, rule, '2027-01-04', 'attended').dbms).toMatchObject({ attended: 1, held: 1 });
    expect(attendanceInputs(SESSIONS, m, rule, '2027-01-04', 'missed').dbms).toMatchObject({ attended: 0, held: 1 });
  });

  it('adds subjects up for the overall number', () => {
    const inputs = attendanceInputs(SESSIONS, marks, [{ subjectId: 'dbms', minPercent: 75 }, { subjectId: 'lab', minPercent: 80 }], '2027-01-11');
    expect(overallInput(inputs, 75)).toEqual({ attended: 4, held: 5, remaining: 5, minPercent: 75 });
  });
});

describe('unmarkedPast', () => {
  it('finds past classes the student forgot to mark', () => {
    const marks: Marks = { [sessionKey('2027-01-04', 'dbms-mon')]: 'attended' };
    expect(unmarkedPast(SESSIONS, marks, '2027-01-07').map((x) => x.date)).toEqual(['2027-01-05', '2027-01-06']);
  });
});

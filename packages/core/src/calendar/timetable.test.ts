import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PERIODS,
  fromMinutes,
  nextPeriod,
  periodIssues,
  periodsCovered,
  slotClashes,
  slotsOn,
  to12h,
  toMinutes,
  type Period,
} from './timetable';
import type { TimetableSlot } from './types';

describe('time helpers', () => {
  it('converts times', () => {
    expect(toMinutes('09:50')).toBe(590);
    expect(fromMinutes(590)).toBe('09:50');
    expect(to12h('14:20')).toBe('2:20 PM');
    expect(to12h('00:05')).toBe('12:05 AM');
    expect(to12h('12:30')).toBe('12:30 PM');
    expect(() => toMinutes('9:50')).toThrow(RangeError);
    expect(() => toMinutes('24:00')).toThrow(RangeError);
  });
});

describe('periods', () => {
  it('the default Indian college day has no problems', () => {
    expect(periodIssues(DEFAULT_PERIODS)).toEqual([]);
  });

  it('finds bad times, backwards periods and overlaps', () => {
    const periods: Period[] = [
      { id: 'a', start: '09:00', end: '10:00' },
      { id: 'b', start: '09:30', end: '10:30' },
      { id: 'c', start: '11:00', end: '10:00' },
      { id: 'd', start: '25:00', end: '26:00' },
    ];
    expect(periodIssues(periods)).toEqual([
      { kind: 'ends-before-start', periodId: 'c' },
      { kind: 'bad-time', periodId: 'd' },
      { kind: 'overlap', periodIds: ['a', 'b'] },
    ]);
  });

  it('adds the next period after the last one, same length', () => {
    expect(nextPeriod(DEFAULT_PERIODS, 'p8')).toEqual({ id: 'p8', label: 'P8', start: '16:00', end: '16:50' });
    expect(nextPeriod([], 'p1')).toEqual({ id: 'p1', label: 'P1', start: '09:00', end: '09:50' });
  });

  it('knows which periods a lab covers, skipping breaks', () => {
    expect(periodsCovered(DEFAULT_PERIODS, '13:30', '16:00').map((p) => p.label)).toEqual(['P5', 'P6', 'P7']);
    expect(periodsCovered(DEFAULT_PERIODS, '10:00', '12:30').map((p) => p.label)).toEqual(['P3', 'P4']);
  });
});

describe('slot clashes', () => {
  const slot = (id: string, weekday: TimetableSlot['weekday'], start: string, end: string, extra: Partial<TimetableSlot> = {}): TimetableSlot => ({
    id,
    subjectId: id,
    weekday,
    start,
    end,
    ...extra,
  });

  it('flags overlapping classes on the same day only', () => {
    const slots = [slot('a', 1, '09:00', '10:00'), slot('b', 1, '09:50', '10:40'), slot('c', 2, '09:00', '10:00'), slot('d', 1, '10:00', '11:00')];
    expect(slotClashes(slots).map(([x, y]) => `${x.id}-${y.id}`)).toEqual(['a-b', 'b-d']);
  });

  it('ignores clashes between an old and a new version of the timetable', () => {
    const slots = [slot('old', 1, '09:00', '10:00', { validTo: '2027-01-15' }), slot('new', 1, '09:00', '10:00', { validFrom: '2027-01-16' })];
    expect(slotClashes(slots)).toEqual([]);
  });

  it('lists a day in time order', () => {
    const slots = [slot('late', 1, '14:00', '15:00'), slot('early', 1, '09:00', '10:00'), slot('tue', 2, '08:00', '09:00')];
    expect(slotsOn(slots, 1).map((s) => s.id)).toEqual(['early', 'late']);
  });
});

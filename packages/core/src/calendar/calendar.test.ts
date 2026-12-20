import { describe, expect, it } from 'vitest';
import {
  addDays,
  classifyDay,
  eachDay,
  generateSessions,
  nationalHolidayEntries,
  nationalHolidayList,
  remainingUnits,
  semesterDays,
  toDayNumber,
  weekOfMonth,
  weekdayOf,
  workingDaysSummary,
  WEEKDAY_NAMES,
  NATIONAL_HOLIDAY_LISTS,
  holidayId,
  isOnByDefault,
  type CalendarEntry,
  type CalendarRules,
  type TimetableSlot,
} from './index';

// January 2027: the 1st is a Friday. Saturdays 2, 9, 16, 23, 30; Sundays 3, 10, 17, 24, 31.
const RULES: CalendarRules = { semesterStart: '2027-01-04', lastTeachingDay: '2027-01-31', saturdays: '2nd-4th-off' };

const college = (from: string, to: string, kind: CalendarEntry['kind'], name: string, extra: Partial<CalendarEntry> = {}): CalendarEntry => ({
  from,
  to,
  kind,
  name,
  source: 'college',
  ...extra,
});

const ENTRIES: CalendarEntry[] = [
  ...nationalHolidayEntries([2027]), // includes Republic Day, Tue 26 Jan
  college('2027-01-18', '2027-01-20', 'exam-period', 'Mid-sem exams'),
  college('2027-01-23', '2027-01-23', 'working-day', 'Compensatory working Saturday', { followsWeekday: 1 }),
];

describe('dates', () => {
  it('does day arithmetic across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('knows weekdays and which Saturday of the month it is', () => {
    expect(WEEKDAY_NAMES[weekdayOf('2027-01-01')]).toBe('Friday');
    expect(WEEKDAY_NAMES[weekdayOf('2027-10-29')]).toBe('Friday'); // Diwali 2027
    expect(weekOfMonth('2027-01-09')).toBe(2);
    expect(weekOfMonth('2027-01-23')).toBe(4);
    expect(weekOfMonth('2027-01-30')).toBe(5);
  });

  it('rejects dates that do not exist', () => {
    expect(() => toDayNumber('2027-02-29')).toThrow(RangeError);
    expect(() => toDayNumber('2027-13-01')).toThrow(RangeError);
    expect(() => toDayNumber('27-1-1')).toThrow(RangeError);
  });

  it('lists every day in a range, both ends included', () => {
    expect(eachDay('2027-01-30', '2027-02-02')).toEqual(['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']);
    expect(eachDay('2027-01-02', '2027-01-01')).toEqual([]);
  });
});

describe('built-in Indian holidays and festivals (2027)', () => {
  const list = nationalHolidayList(2027)!;

  it('has the 17 main holidays on by default and the other festivals as suggestions', () => {
    expect(list.holidays.filter(isOnByDefault)).toHaveLength(17);
    expect(nationalHolidayEntries([2027])).toHaveLength(17);
    expect(list.holidays.length).toBeGreaterThan(40);
  });

  it('covers every major religion', () => {
    const religions = new Set(list.holidays.map((h) => h.religion));
    for (const r of ['National', 'Hindu', 'Muslim', 'Christian', 'Sikh', 'Jain', 'Buddhist', 'Parsi'] as const) {
      expect(religions.has(r), r).toBe(true);
    }
  });

  it('lets the student switch festivals on and main holidays off', () => {
    const diwali = list.holidays.find((h) => h.name === 'Diwali')!;
    const chhath = list.holidays.find((h) => h.name === 'Chhath Puja')!;
    const entries = nationalHolidayEntries([2027], { [holidayId(diwali)]: false, [holidayId(chhath)]: true });
    expect(entries.map((e) => e.name)).toContain('Chhath Puja');
    expect(entries.map((e) => e.name)).not.toContain('Diwali');
    expect(entries).toHaveLength(17);
    expect(holidayId(diwali)).toBe('2027-10-29:diwali');
  });

  it('gives every holiday a unique id', () => {
    const ids = list.holidays.map(holidayId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has 2026 too, with the same 17 main holidays (semesters running now span 2026–27)', () => {
    const y2026 = nationalHolidayList(2026)!;
    expect(y2026.holidays.filter(isOnByDefault)).toHaveLength(17);
    expect(nationalHolidayEntries([2026, 2027])).toHaveLength(34);
    expect(y2026.holidays.find((h) => h.name === 'Christmas')?.date).toBe('2026-12-25');
  });

  it('every date is real, in the right year, and on the weekday the source printed', () => {
    for (const l of NATIONAL_HOLIDAY_LISTS) {
      for (const h of l.holidays) {
        expect(h.date.startsWith(`${l.year}-`), h.name).toBe(true);
        expect(WEEKDAY_NAMES[weekdayOf(h.date)], `${h.name} ${h.date}`).toBe(h.weekday);
      }
    }
  });

  it('marks every Islamic-calendar date as able to shift with moon sighting', () => {
    for (const h of list.holidays.filter((x) => x.religion === 'Muslim')) expect(h.mayShift, h.name).toBe(true);
  });

  it('returns nothing for a year we have no list for', () => {
    expect(nationalHolidayEntries([1999])).toEqual([]);
  });
});

describe('classifyDay', () => {
  it('Sundays and the 2nd/4th Saturdays are off; other Saturdays work', () => {
    expect(classifyDay('2027-01-10', RULES, []).status).toBe('weekly-off'); // Sunday
    expect(classifyDay('2027-01-09', RULES, []).status).toBe('weekly-off'); // 2nd Saturday
    expect(classifyDay('2027-01-16', RULES, []).status).toBe('working'); // 3rd Saturday
    expect(classifyDay('2027-01-30', RULES, []).status).toBe('working'); // 5th Saturday
  });

  it('supports every Saturday rule', () => {
    const sat = '2027-01-02'; // 1st Saturday
    expect(classifyDay(sat, { ...RULES, semesterStart: '2027-01-01', saturdays: 'all-working' }, []).status).toBe('working');
    expect(classifyDay(sat, { ...RULES, semesterStart: '2027-01-01', saturdays: 'all-off' }, []).status).toBe('weekly-off');
    expect(classifyDay(sat, { ...RULES, semesterStart: '2027-01-01', saturdays: '1st-3rd-off' }, []).status).toBe('weekly-off');
    expect(classifyDay(sat, { ...RULES, semesterStart: '2027-01-01', saturdays: '2nd-4th-off' }, []).status).toBe('working');
  });

  it('applies holidays, exam periods and declared working days', () => {
    expect(classifyDay('2027-01-26', RULES, ENTRIES)).toMatchObject({ status: 'holiday', entry: { name: 'Republic Day' } });
    expect(classifyDay('2027-01-19', RULES, ENTRIES).status).toBe('exam-period');
    expect(classifyDay('2027-01-23', RULES, ENTRIES)).toMatchObject({ status: 'declared-working', timetableWeekday: 1 });
  });

  it('is outside the semester before the start and after the last teaching day', () => {
    expect(classifyDay('2027-01-03', RULES, ENTRIES).status).toBe('outside-semester');
    expect(classifyDay('2027-02-01', RULES, ENTRIES).status).toBe('outside-semester');
  });

  describe('which entry wins', () => {
    it('college beats national: a college working day on Republic Day', () => {
      const e = [...ENTRIES, college('2027-01-26', '2027-01-26', 'working-day', 'Classes as usual')];
      expect(classifyDay('2027-01-26', RULES, e).status).toBe('declared-working');
    });

    it('manual beats college: "college closed today" on a declared working day', () => {
      const e: CalendarEntry[] = [...ENTRIES, { from: '2027-01-23', to: '2027-01-23', kind: 'holiday', name: 'Rain', source: 'manual' }];
      expect(classifyDay('2027-01-23', RULES, e)).toMatchObject({ status: 'holiday', entry: { name: 'Rain' } });
    });

    it('a shorter entry beats a longer one from the same source', () => {
      const e = [college('2027-01-25', '2027-01-29', 'vacation', 'Break'), college('2027-01-27', '2027-01-27', 'working-day', 'Extra day')];
      expect(classifyDay('2027-01-27', RULES, e).status).toBe('declared-working');
      expect(classifyDay('2027-01-28', RULES, e).status).toBe('vacation');
    });

    it('on a full tie, a day off beats a working day', () => {
      const e = [college('2027-01-27', '2027-01-27', 'working-day', 'A'), college('2027-01-27', '2027-01-27', 'holiday', 'B')];
      expect(classifyDay('2027-01-27', RULES, e).status).toBe('holiday');
    });
  });

  it('rejects broken input', () => {
    expect(() => classifyDay('2027-01-05', { ...RULES, lastTeachingDay: '2027-01-01' }, [])).toThrow(RangeError);
    expect(() => classifyDay('2027-01-05', RULES, [college('2027-01-06', '2027-01-05', 'holiday', 'Backwards')])).toThrow(RangeError);
  });
});

describe('workingDaysSummary', () => {
  it('counts the real working days of the semester', () => {
    // 28 days − 4 Sundays − 2 Saturdays (9th, 23rd) = 22; − Republic Day = 21;
    // − 3 exam days = 18; + Sat 23rd declared working = 19.
    const s = workingDaysSummary(RULES, ENTRIES, '2027-01-18');
    expect(s.total).toBe(19);
    expect(s.daysOff).toEqual({ 'weekly-off': 5, holiday: 1, 'exam-period': 3, vacation: 0 });
    // Before the 18th: 4–8, 11–15 and Sat 16th = 11. Left: 21, 22, 23, 25, 27, 28, 29, 30 = 8.
    expect(s.done).toBe(11);
    expect(s.left).toBe(8);
  });

  it('accounts for every day of the semester exactly once', () => {
    for (const saturdays of ['all-working', 'all-off', '2nd-4th-off', '1st-3rd-off'] as const) {
      const rules = { ...RULES, saturdays, semesterStart: '2027-01-01', lastTeachingDay: '2027-05-31' };
      const s = workingDaysSummary(rules, nationalHolidayEntries([2027]), '2027-03-01');
      const off = Object.values(s.daysOff).reduce((a, b) => a + b, 0);
      expect(s.total + off).toBe(semesterDays(rules, []).length);
      expect(s.done + s.left).toBe(s.total);
    }
  });
});

describe('generateSessions and remainingUnits', () => {
  const SLOTS: TimetableSlot[] = [
    { id: 'dbms-mon', subjectId: 'dbms', weekday: 1, start: '09:00', end: '10:00' },
    { id: 'dbms-wed', subjectId: 'dbms', weekday: 3, start: '09:00', end: '10:00' },
    { id: 'os-mon', subjectId: 'os', weekday: 1, start: '11:00', end: '12:00' },
    { id: 'lab-fri', subjectId: 'lab', weekday: 5, start: '14:00', end: '17:00', weight: 3 },
    { id: 'maths-sat', subjectId: 'maths', weekday: 6, start: '10:00', end: '11:00' },
  ];
  const sessions = generateSessions(RULES, ENTRIES, SLOTS);
  const count = (subject: string) => sessions.filter((s) => s.subjectId === subject).length;

  it('lays the timetable onto the real working days', () => {
    // Monday timetable runs on 4, 11, 25 and on Sat 23 (follows Monday); 18th is exams.
    // Wednesdays: 6, 13, 27 (20th is exams).
    expect(count('dbms')).toBe(7);
    expect(count('os')).toBe(4);
    expect(count('lab')).toBe(4); // Fridays 8, 15, 22, 29
    expect(count('maths')).toBe(2); // working Saturdays 16, 30; the 23rd follows Monday
    expect(sessions.filter((s) => s.date === '2027-01-23').map((s) => s.subjectId)).toEqual(['dbms', 'os']);
  });

  it('is sorted by date, then time', () => {
    expect(sessions.slice(0, 2).map((s) => `${s.date} ${s.start} ${s.subjectId}`)).toEqual([
      '2027-01-04 09:00 dbms',
      '2027-01-04 11:00 os',
    ]);
  });

  it('gives R per subject and overall, counting weights', () => {
    expect(remainingUnits(sessions, '2027-01-04')).toBe(7 + 4 + 12 + 2);
    // From Thu 21st: DBMS 23, 25, 27 · OS 23, 25 · Lab 22, 29 (×3) · Maths 30
    expect(remainingUnits(sessions, '2027-01-21', 'dbms')).toBe(3);
    expect(remainingUnits(sessions, '2027-01-21', 'os')).toBe(2);
    expect(remainingUnits(sessions, '2027-01-21', 'lab')).toBe(6);
    expect(remainingUnits(sessions, '2027-01-21')).toBe(12);
  });

  it('respects a timetable change mid-semester', () => {
    const changed: TimetableSlot[] = [
      { id: 'os-old', subjectId: 'os', weekday: 1, start: '11:00', end: '12:00', validTo: '2027-01-15' },
      { id: 'os-new', subjectId: 'os', weekday: 2, start: '11:00', end: '12:00', validFrom: '2027-01-16' },
    ];
    // Old slot: Mondays 4 and 11. New slot: Tuesdays from the 16th are 19 (exams) and 26 (Republic Day).
    expect(generateSessions(RULES, ENTRIES, changed).map((s) => s.date)).toEqual(['2027-01-04', '2027-01-11']);
  });

  it('rejects a bad weight', () => {
    expect(() => generateSessions(RULES, [], [{ ...SLOTS[0]!, weight: 0 }])).toThrow(RangeError);
  });
});

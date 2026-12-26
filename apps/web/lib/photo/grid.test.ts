import { describe, expect, it } from 'vitest';
import { placedToRows, tableToTimetable, timeRange, type PlacedText, isUnknownTime, tidyPhotoRows } from './grid';

describe('timeRange', () => {
  it('reads 12-hour college times without AM/PM', () => {
    expect(timeRange('9:00-9:50')).toEqual({ start: '09:00', end: '09:50' });
    expect(timeRange('1.30 – 2.20')).toEqual({ start: '13:30', end: '14:20' });
    expect(timeRange('11:10 to 12:00')).toEqual({ start: '11:10', end: '12:00' });
  });
  it('honours AM/PM when written', () => {
    expect(timeRange('11:00 AM - 12:40 PM')).toEqual({ start: '11:00', end: '12:40' });
    expect(timeRange('04:00 PM - 05:00 PM')).toEqual({ start: '16:00', end: '17:00' });
  });
  it('is null for non-times', () => {
    expect(timeRange('DBMS')).toBeNull();
  });
});

const TABLE = [
  ['Day / Time', '9:00-9:50', '9:50-10:40', '10:40-11:00', '11:00-11:50', '1:30-2:20', '2:20-3:10', '3:10-4:00'],
  ['Monday', 'CS301 DBMS (LH-4)', 'OS', 'BREAK', 'Maths', 'DS Lab', '', ''],
  ['Tuesday', 'OS', 'CS301 DBMS (LH-4)', 'Break', 'Free', 'CN', 'CN', '-'],
  ['Wed', 'Maths / OS', '', 'Break', 'CN', '', '', ''],
  ['', '', '', '', '', '', '', ''],
  ['CS301', 'Database Management Systems'],
  ['OS', 'Operating Systems'],
];

describe('tableToTimetable', () => {
  const r = tableToTimetable(TABLE);

  it('reads days, period times and subjects', () => {
    expect(r.readable).toBe(true);
    expect(r.classes.filter((c) => c.day === 'Mon').map((c) => [c.start, c.end, c.subject, c.room])).toEqual([
      ['09:00', '09:50', 'CS301', 'LH-4'],
      ['09:50', '10:40', 'OS', ''],
      ['11:00', '11:50', 'Maths', ''],
      ['13:30', '16:00', 'DS Lab', ''],
    ]);
  });

  it('stretches a lab over the empty merged cells after it', () => {
    const lab = r.subjects.find((s) => s.name === 'DS Lab');
    expect(lab?.type).toBe('lab');
  });

  it('keeps two theory periods in a row as two classes', () => {
    expect(r.classes.filter((c) => c.day === 'Tue' && c.subject === 'CN')).toHaveLength(2);
  });

  it('skips breaks, free periods and dashes', () => {
    expect(r.classes.some((c) => /break|free|-/i.test(c.subject))).toBe(false);
  });

  it('takes the first of two options and says so', () => {
    expect(r.classes.find((c) => c.day === 'Wed' && c.start === '09:00')?.subject).toBe('Maths');
    expect(r.note).toMatch(/two options/);
  });

  it('uses a legend for full names', () => {
    expect(r.subjects.find((s) => s.code === 'CS301')?.name).toBe('Database Management Systems');
    // A code-only cell gets the legend name.
    const t = tableToTimetable([
      ['', '9:00-9:50'],
      ['Mon', 'CS301'],
      ['Tue', 'CS301'],
      ['CS301', 'Database Management Systems'],
    ]);
    expect(t.subjects[0]).toEqual({ name: 'Database Management Systems', code: 'CS301', type: 'theory' });
  });

  it('reads tables with the days across the top', () => {
    const t = tableToTimetable([
      ['Time', 'Mon', 'Tue'],
      ['9:00-9:50', 'OS', 'DBMS'],
      ['9:50-10:40', 'DBMS', ''],
    ]);
    expect(t.classes.map((c) => `${c.day} ${c.start} ${c.subject}`)).toEqual(['Mon 09:00 OS', 'Mon 09:50 DBMS', 'Tue 09:00 DBMS']);
  });

  it('says what is missing when it cannot read a table', () => {
    expect(tableToTimetable([['Name', 'Marks']]).readable).toBe(false);
    expect(tableToTimetable([['', 'P1'], ['Mon', 'OS'], ['Tue', 'OS']]).note).toMatch(/class times/);
  });
});

describe('placedToRows', () => {
  // A small PDF-like page: header times, then day rows; "9:00 - 9:50" arrives in 3 pieces.
  const t = (text: string, x: number, y: number): PlacedText => ({ text, x, y, w: text.length * 5, h: 10 });
  const page: PlacedText[] = [
    t('Time', 10, 10),
    t('9:00', 100, 10), t('-', 122, 10), t('9:50', 131, 10),
    t('9:50', 200, 10), t('-', 222, 10), t('10:40', 231, 10),
    t('Monday', 10, 50), t('DBMS', 105, 50), t('OS', 210, 50),
    t('LH-4', 105, 62),
    t('Tuesday', 10, 90), t('OS', 105, 90),
  ];

  it('rebuilds the table from positions', () => {
    const rows = placedToRows(page);
    expect(rows[0]).toEqual(['', '9:00 - 9:50', '9:50 - 10:40']);
    expect(rows[1]).toEqual(['Monday', 'DBMS LH-4', 'OS']);
    expect(rows[2]).toEqual(['Tuesday', 'OS', '']);
    const tt = tableToTimetable(rows);
    expect(tt.classes[0]).toEqual({ day: 'Mon', start: '09:00', end: '09:50', subject: 'DBMS', room: 'LH-4' });
  });

  it('rebuilds a table with the days across the top', () => {
    const rows = placedToRows([
      t('Time', 10, 10), t('Monday', 100, 10), t('Tuesday', 200, 10),
      t('9:00-9:50', 10, 50), t('DBMS', 105, 50), t('LH-4', 105, 62), t('OS', 210, 50),
      t('10:00-10:50', 10, 90), t('CN', 210, 90),
    ]);
    expect(rows).toEqual([['', 'Monday', 'Tuesday'], ['9:00-9:50', 'DBMS LH-4', 'OS'], ['10:00-10:50', '', 'CN']]);
    expect(tableToTimetable(rows).classes[0]).toEqual({ day: 'Mon', start: '09:00', end: '09:50', subject: 'DBMS', room: 'LH-4' });
  });

  it('gives nothing when there are no days', () => {
    expect(placedToRows([t('Hello', 0, 0)])).toEqual([]);
  });
});

describe('tidying a table read off a photo', () => {
  const photo = [
    ['Dws', '9:30- 10:30', '10:30 11:30', '', '1:10-2:10'],
    ['Mon', 'SRP', 'RDBMS', 'OOPM', 'COA'],
    ['', 'COA', 'RDBMS', 'OOPM', '-'],
    ['Wed', 'SRP', 'OOPM', 'FLAT', 'COA'],
  ];

  it('names the days in between from two it could read', () => {
    expect(tidyPhotoRows(photo).slice(1).map((r) => r[0])).toEqual(['Mon', 'Tue', 'Wed']);
  });

  it('fills a smudged time from the periods beside it', () => {
    expect(tidyPhotoRows(photo)[0]).toEqual(['', '09:30-10:30', '10:30-11:30', '11:30-12:30', '13:10-14:10']);
  });

  it('keeps classes whose time it could not read, for the student to fill', () => {
    const rows = [['', '9:00-9:50', ''], ['Mon', 'OS', 'CN'], ['Tue', 'CN', 'OS']];
    const x = tableToTimetable(rows, true);
    expect(x.classes).toHaveLength(4);
    const lost = x.classes.filter((c) => isUnknownTime(c.start));
    expect(lost).toHaveLength(2);
    expect(lost[0]!.start).toBe(lost[1]!.start);
    expect(tableToTimetable(rows).classes.some((c) => isUnknownTime(c.start))).toBe(false);
  });

  it('takes the first of two lab batches written without spaces', () => {
    const x = tableToTimetable([['', '9:00-10:50'], ['Mon', 'DBMS LAB/OOPM LAB'], ['Tue', 'OS']]);
    expect(x.classes[0]!.subject).toBe('DBMS LAB');
  });
});

it('names letter-only subjects from the list under the table, not from the teachers’ list', () => {
  const x = tableToTimetable([['', '9:30-10:30', '10:30-11:30'], ['Mon', 'OOPM', 'SRP'], ['Tue', 'SRP', 'OOPM'], ['OOPM', 'Object Oriented Programming', 'SRP:', 'Dr. P. Rao'], ['SRP', 'Statistics and Random Processes']]);
  expect(x.subjects).toEqual([
    { code: 'OOPM', name: 'Object Oriented Programming', type: 'theory' },
    { code: 'SRP', name: 'Statistics and Random Processes', type: 'theory' },
  ]);
});

import { describe, expect, it } from 'vitest';
import { examLabel, examList, examPrediction, examSchedules, findDate, paperFromText, papersFromRows, papersFromText } from './exams';
import { sampleData } from './sample';
import { semesterOverDay, type AppData } from './store';

describe('reading exam dates', () => {
  it.each([
    ['12/05/2026', '2026-05-12'],
    ['12-05-26', '2026-05-12'],
    ['12.5.2026', '2026-05-12'],
    ['12/05', '2027-05-12'],
    ['12th May', '2027-05-12'],
    ['12 May 2026', '2026-05-12'],
    ['May 12, 2026', '2026-05-12'],
    ['12-May-26', '2026-05-12'],
    ['2026-05-12', '2026-05-12'],
  ])('“%s”', (text, date) => {
    expect(findDate(text, 2027)?.date).toBe(date);
  });

  it('ignores impossible dates', () => {
    expect(findDate('31/02/2026', 2027)).toBeNull();
    expect(findDate('no date here', 2027)).toBeNull();
  });

  it('a line: date, weekday, subject and time', () => {
    expect(paperFromText('1. 12/05/2026 (Tue) Operating Systems 10:00-13:00', 2027)).toEqual({ date: '2026-05-12', subject: 'Operating Systems', time: '10:00-13:00' });
    expect(paperFromText('DBMS – 14th May', 2026)).toEqual({ date: '2026-05-14', subject: 'DBMS' });
  });

  it('a pasted WhatsApp message, one paper per line, sorted', () => {
    const text = `End sem date sheet 😬
15/05 Fri - CN
12/05 Tue - OS
14/05 Thu - DBMS (CS301) 2pm-5pm
All the best!`;
    expect(papersFromText(text, 2026)).toEqual([
      { date: '2026-05-12', subject: 'OS' },
      { date: '2026-05-14', subject: 'DBMS (CS301)', time: '2pm-5pm' },
      { date: '2026-05-15', subject: 'CN' },
    ]);
  });

  it('a table from Excel or Word: header rows are skipped', () => {
    const rows = [
      ['S.No', 'Date', 'Day', 'Subject', 'Time'],
      ['1', '2026-05-12', 'Tuesday', 'Operating Systems (CS402)', '10:00 - 13:00'],
      ['2', '14/05/2026', 'Thursday', 'Database Management Systems', '10:00 - 13:00'],
    ];
    expect(papersFromRows(rows, 2026)).toEqual([
      { date: '2026-05-12', subject: 'Operating Systems (CS402)', time: '10:00 - 13:00' },
      { date: '2026-05-14', subject: 'Database Management Systems', time: '10:00 - 13:00' },
    ]);
  });
});

describe('schedules the app already knows', () => {
  const base = sampleData('2026-12-16');

  it('an exam range in this semester\'s calendar counts as official dates', () => {
    const sem = base.semester!;
    const data: AppData = {
      ...base,
      entries: [...base.entries, { id: 'x', from: addDaysIso(sem.lastTeachingDay, 5), to: addDaysIso(sem.lastTeachingDay, 14), kind: 'exam-period', name: 'End sem', source: 'manual' }],
    };
    const s = examSchedules(data).filter((x) => x.source === 'official');
    expect(s).toHaveLength(1);
    expect(s[0]!.kind).toBe('end');
    expect(examPrediction(data, 'end')!.confidence).toBe('official');
  });

  it('a rough guess keeps its paper count, and a full date sheet wins as official (ADR 0049)', () => {
    const sem = base.semester!;
    const start = addDaysIso(sem.lastTeachingDay, 7);
    const rough: AppData = {
      ...base,
      entries: [
        ...base.entries.filter((e) => e.kind !== 'exam-period'),
        { id: 'r', from: start, to: addDaysIso(start, 13), kind: 'exam-period', name: 'End-sem exams', source: 'college', examKind: 'end', roughStart: { month: start.slice(0, 7), week: 2 }, paperCount: 6 },
      ],
    };
    expect(examSchedules(rough).find((x) => x.label.includes('rough guess'))?.paperCount).toBe(6);
    const papers = [
      { date: addDaysIso(start, 0), subject: 'OS' },
      { date: addDaysIso(start, 2), subject: 'DBMS' },
      { date: addDaysIso(start, 5), subject: 'CN' },
    ];
    const sheet: AppData = { ...rough, entries: rough.entries.map((e) => (e.id === 'r' ? { ...e, roughStart: undefined, papers, to: papers[2]!.date } : e)) };
    const official = examSchedules(sheet).find((x) => x.source === 'official' && x.kind === 'end');
    expect(official?.papers.map((p) => p.subject)).toEqual(['OS', 'DBMS', 'CN']);
    expect(examPrediction(sheet, 'end')?.confidence).toBe('official');
  });

  it('a rough exam guess is one more clue, not official dates (ADR 0048)', () => {
    const sem = base.semester!;
    const data: AppData = {
      ...base,
      entries: [
        ...base.entries.filter((e) => e.kind !== 'exam-period'),
        { id: 'r', from: addDaysIso(sem.lastTeachingDay, 7), to: addDaysIso(sem.lastTeachingDay, 20), kind: 'exam-period', name: 'End sem', source: 'manual', roughStart: { month: addDaysIso(sem.lastTeachingDay, 7).slice(0, 7), week: 2 } },
      ],
    };
    const s = examSchedules(data);
    expect(s.some((x) => x.source === 'official')).toBe(false);
    const rough = s.find((x) => x.id === 'rough-0' || x.label.includes('rough guess'));
    expect(rough?.source).toBe('own');
    expect(rough?.kind).toBe('end');
    const p = examPrediction(data, 'end');
    expect(p).not.toBeNull();
    expect(p!.confidence).not.toBe('official');
  });

  it('nothing to go on: no prediction', () => {
    expect(examPrediction({ ...base, exams: [], entries: base.entries.filter((e) => e.kind !== 'exam-period'), history: [] }, 'end')).toBeNull();
  });
});

function addDaysIso(d: string, n: number): string {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

describe('exam types (ADR 0050)', () => {
  const withExams = (): AppData => {
    const d = sampleData('2026-12-16');
    const end = d.semester!.lastTeachingDay;
    const add = (n: number) => new Date(Date.parse(end) + n * 86400000).toISOString().slice(0, 10);
    return {
      ...d,
      entries: [
        ...d.entries.filter((e) => e.kind !== 'exam-period'),
        { id: 'm1', kind: 'exam-period', name: 'Mid-sem exams', from: d.semester!.start.replace(/-\d\d$/, '-20'), to: d.semester!.start.replace(/-\d\d$/, '-24'), source: 'college', examKind: 'mid' },
        { id: 'lab', kind: 'exam-period', name: 'Lab exams', from: add(-5), to: add(-2), source: 'college', examKind: 'lab' },
        { id: 'end', kind: 'exam-period', name: 'End-sem exams', from: add(6), to: add(18), source: 'college', examKind: 'end' },
      ],
    };
  };

  it('lists every exam in date order with a clear name', () => {
    const d = withExams();
    const list = examList(d);
    expect(list.map((x) => x.kind)).toEqual(['mid', 'lab', 'end']);
    expect(list.map((x) => examLabel(x, list))).toEqual(['Mid-sem', 'Lab exams', 'End-sem']);
  });

  it('lab exams never feed Bunty’s mid/end guess', () => {
    const d = withExams();
    expect(examSchedules(d).some((s) => s.label.startsWith('Lab exams'))).toBe(false);
  });

  it('the semester is over after its end-sems, not on the last class day', () => {
    const d = withExams();
    expect(semesterOverDay(d)).toBe(d.entries.find((e) => e.id === 'end')!.to);
    expect(semesterOverDay({ ...d, entries: [] })).toBe(d.semester!.lastTeachingDay);
  });
});

describe('a date sheet with times across the top', () => {
  it('finds every paper, several a day, and never the same one twice', () => {
    const rows = [
      ['Date', '11.00 AM-12 Noon', '3 PM-4 PM'],
      ['28.10.2026', 'Compiler Design (IT 501)', 'Operating System (IT 502)'],
      ['29.10.2026', '---', 'Computer Networks (IT 504)'],
      ['30.10.2026', '', 'Computer Networks (IT 504)'],
    ];
    expect(papersFromRows(rows, 2026).map((p) => [p.date, p.subject, p.time])).toEqual([
      ['2026-10-28', 'Compiler Design (IT 501)', '11.00 AM-12 Noon'],
      ['2026-10-28', 'Operating System (IT 502)', '3 PM-4 PM'],
      ['2026-10-29', 'Computer Networks (IT 504)', '3 PM-4 PM'],
    ]);
  });
});

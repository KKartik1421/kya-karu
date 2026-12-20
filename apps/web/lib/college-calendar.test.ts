import { describe, expect, it } from 'vitest';
import { calendarFromAi, calendarFromRows, calendarFromText, lineToEntry, markSaved } from './college-calendar';

const SEM = { start: '2026-07-20', end: '2026-11-21' };
const SPRING = { start: '2027-01-04', end: '2027-04-30' };

describe('college calendar from text', () => {
  it('reads a pasted calendar', () => {
    const draft = calendarFromText(
      `ACADEMIC CALENDAR – ODD SEMESTER 2026
20/07/2026  Commencement of classes
15/08/2026  Independence Day
27 Aug – Ganesh Chaturthi
Mid-sem exams 14 Sep to 19 Sep
02/10/2026 Gandhi Jayanti
20-24 Oct Diwali break
Saturday 31 Oct: working day, will follow Monday's timetable
05/11/2026 Fee payment last date
21 Nov 2026 Last teaching day`,
      SEM,
    );
    expect(draft.semesterStart).toBe('2026-07-20');
    expect(draft.lastTeachingDay).toBe('2026-11-21');
    expect(draft.entries.map((e) => [e.from, e.to, e.kind, e.name, e.include])).toEqual([
      ['2026-08-15', '2026-08-15', 'holiday', 'Independence Day', true],
      ['2026-08-27', '2026-08-27', 'holiday', 'Ganesh Chaturthi', true],
      ['2026-09-14', '2026-09-19', 'exam-period', 'Mid-sem exams', true],
      ['2026-10-02', '2026-10-02', 'holiday', 'Gandhi Jayanti', true],
      ['2026-10-20', '2026-10-24', 'vacation', 'Diwali break', true],
      ['2026-10-31', '2026-10-31', 'working-day', 'Working Saturday (Monday timetable)', true],
      ['2026-11-05', '2026-11-05', 'holiday', 'Fee payment last date', false],
    ]);
    expect(draft.entries.find((e) => e.kind === 'working-day')?.followsWeekday).toBe(1);
    expect(draft.entries.find((e) => !e.include)?.why).toBe('event');
  });

  it('puts dates without a year into the semester, across the new year', () => {
    expect(lineToEntry('26 Jan Republic Day', SPRING)).toMatchObject({ entry: { from: '2027-01-26' } });
    expect(lineToEntry('25 Dec Christmas', SPRING)).toMatchObject({ entry: { from: '2026-12-25' } });
  });

  it('a long festival range is a vacation', () => {
    expect(lineToEntry('Durga Puja 15 Oct to 25 Oct', SEM)).toMatchObject({ entry: { kind: 'vacation', from: '2026-10-15', to: '2026-10-25' } });
  });

  it('ignores lines without dates', () => {
    expect(calendarFromText('Note: holidays may change\n\nAll the best', SEM).entries).toEqual([]);
  });
});

describe('college calendar from tables and AI', () => {
  it('reads table rows', () => {
    const draft = calendarFromRows(
      [
        ['S.No', 'Date', 'Day', 'Occasion'],
        ['1', '15-08-2026', 'Saturday', 'Independence Day'],
        ['2', '20.10.2026 to 24.10.2026', 'Tue–Sat', 'Diwali Vacation'],
      ],
      SEM,
    );
    expect(draft.entries.map((e) => [e.from, e.to, e.kind])).toEqual([
      ['2026-08-15', '2026-08-15', 'holiday'],
      ['2026-10-20', '2026-10-24', 'vacation'],
    ]);
  });

  it('fills missing years from the AI and skips bad dates', () => {
    const draft = calendarFromAi(
      {
        readable: true,
        note: '',
        semesterStart: '0000-07-20',
        lastTeachingDay: '',
        entries: [
          { from: '0000-10-31', to: '0000-10-31', kind: 'working-day', name: 'Working Saturday', follows: 'Mon' },
          { from: 'soon', to: '', kind: 'holiday', name: 'Fest', follows: '' },
        ],
      },
      SEM,
    );
    expect(draft.semesterStart).toBe('2026-07-20');
    expect(draft.lastTeachingDay).toBeUndefined();
    expect(draft.entries).toEqual([{ from: '2026-10-31', to: '2026-10-31', kind: 'working-day', name: 'Working Saturday', followsWeekday: 1, include: true }]);
  });

  it('switches off what is already saved', () => {
    const draft = calendarFromText('15/08/2026 Independence Day', SEM);
    const saved = [{ id: 'x', from: '2026-08-15', to: '2026-08-15', kind: 'holiday' as const, name: 'I-Day', source: 'college' as const }];
    expect(markSaved(draft, saved).entries[0]).toMatchObject({ include: false, why: 'saved' });
  });
});

describe('local holidays asked again (ADR 0030)', async () => {
  const { localAsks, localRecords } = await import('./local-holidays');
  const { sampleData } = await import('./sample');
  const TODAY = '2026-12-16';
  const data = sampleData(TODAY);

  it('finds last year’s local holiday in a past semester', () => {
    expect(localRecords(data).map((r) => r.name)).toContain('Shaheed Mela (local)');
  });

  it('asks a few days before it comes round, until answered', () => {
    const [ask] = localAsks(data, TODAY);
    expect(ask).toMatchObject({ name: 'Shaheed Mela (local)', daysAway: 2 });
    expect(localAsks({ ...data, localAsked: { [ask!.key]: 'no' } }, TODAY)).toEqual([]);
  });
});

describe('more calendar lines', () => {
  it('“no classes” makes an event a day off; dates outside the semester are switched off', () => {
    expect(lineToEntry('Annual fest 12 Nov to 14 Nov, no classes', SEM)).toMatchObject({ entry: { kind: 'holiday', include: true, name: 'Annual fest, no classes' } });
    expect(lineToEntry('Winter vacation from 24/12/2026 to 01/01/2027', SPRING)).toMatchObject({ entry: { name: 'Winter vacation', from: '2026-12-24', to: '2027-01-01' } });
    const draft = markSaved(calendarFromText('26/01/2026 Republic Day\n15/08/2026 Independence Day', SEM), [], SEM);
    expect(draft.entries.map((e) => [e.from, e.include, e.why])).toEqual([
      ['2026-01-26', false, 'outside'],
      ['2026-08-15', true, undefined],
    ]);
  });
});

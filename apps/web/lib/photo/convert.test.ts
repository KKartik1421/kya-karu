import { describe, expect, it } from 'vitest';
import { draftIssues, mergeTimetable, periodsFromClasses, planSave, toDraft } from './convert';
import type { ClassSlot } from '../store';
import type { ExtractedTimetable } from './schema';
import type { Subject } from '../store';

const photo: ExtractedTimetable = {
  readable: true,
  note: 'Check the Friday lab room.',
  subjects: [
    { name: 'Operating Systems', code: 'OS', type: 'theory' },
    { name: 'Database Systems', code: 'DBMS', type: 'theory' },
    { name: 'DBMS Lab', code: 'DBL', type: 'lab' },
  ],
  classes: [
    { day: 'Mon', start: '9:00', end: '9:50', subject: 'OS', room: 'LH-2' },
    { day: 'Mon', start: '09:50', end: '10:40', subject: 'DBMS', room: '' },
    { day: 'Tue', start: '10:50', end: '11:40', subject: 'Database Systems', room: '' },
    { day: 'Fri', start: '13:30', end: '16:00', subject: 'DBL', room: 'Lab 3' },
    { day: 'Fri', start: '13:30', end: '14:20', subject: 'OS', room: '' },
    { day: 'Wed', start: '13:30', end: '14:20', subject: 'Maths', room: '' },
    { day: 'Wed', start: '14:20', end: '15:10', subject: 'OS', room: '' },
    { day: 'Thu', start: '15:10', end: '16:00', subject: 'OS', room: '' },
  ],
};

let n = 0;
const id = (p: string) => `${p}-${++n}`;

describe('timetable photo → app data', () => {
  it('pads times, matches subjects by code or name, and keeps unknown subjects', () => {
    const d = toDraft(photo, []);
    expect(d.classes[0]).toMatchObject({ weekday: 1, start: '09:00', end: '09:50', room: 'LH-2' });
    const tue = d.classes.find((c) => c.weekday === 2)!;
    expect(d.subjects.find((s) => s.key === tue.subject)!.code).toBe('DBMS');
    expect(d.subjects.some((s) => s.name === 'Maths')).toBe(true);
    expect(d.note).toBe('Check the Friday lab room.');
  });

  it('links to subjects the student already has, so marks are kept', () => {
    const existing: Subject[] = [{ id: 'old-os', name: 'OS', code: 'os', type: 'theory', color: '#5B3DF5' }];
    const d = toDraft(photo, existing);
    expect(d.subjects.find((s) => s.code === 'OS')!.existingId).toBe('old-os');
    const plan = planSave(d, existing, id);
    expect(plan.subjects.filter((s) => s.id === 'old-os')).toHaveLength(1);
    expect(plan.slots.filter((s) => s.subjectId === 'old-os')).toHaveLength(4);
  });

  it('flags clashes and bad times for the student to fix', () => {
    const issues = draftIssues(toDraft(photo, []));
    expect([...issues.values()].filter((v) => v === 'clash')).toHaveLength(2); // Friday lab vs OS
    const bad = toDraft({ ...photo, classes: [{ day: 'Mon', start: '10:00', end: '09:00', subject: 'OS', room: '' }] }, []);
    expect([...draftIssues(bad).values()]).toEqual(['end-before-start']);
  });

  it('builds periods with breaks and lunch from the class times', () => {
    const p = periodsFromClasses([
      { start: '09:00', end: '09:50' },
      { start: '09:50', end: '10:40' },
      { start: '10:50', end: '11:40' },
      { start: '13:30', end: '14:20' },
      { start: '14:20', end: '15:10' },
      { start: '15:10', end: '16:00' },
      { start: '13:30', end: '16:00' },
    ]);
    expect(p.map((x) => `${x.label} ${x.start}-${x.end}`)).toEqual([
      'P1 09:00-09:50',
      'P2 09:50-10:40',
      'Break 10:40-10:50',
      'P3 10:50-11:40',
      'Lunch 11:40-13:30',
      'P4 13:30-14:20',
      'P5 14:20-15:10',
      'P6 15:10-16:00',
    ]);
  });

  it('counts a lab spanning three periods as one class', () => {
    const d = toDraft({ ...photo, classes: photo.classes.filter((c) => !(c.day === 'Fri' && c.subject === 'OS')) }, []);
    const plan = planSave(d, [], id);
    const lab = plan.slots.find((s) => s.weekday === 5)!;
    expect(lab.weight).toBeUndefined();
    expect([lab.start, lab.end]).toEqual(['13:30', '16:00']);
    expect(lab.room).toBe('Lab 3');
  });

  it('keeps past attendance: old classes end yesterday once anything is marked', () => {
    const old: ClassSlot[] = [
      { id: 'a', subjectId: 's', weekday: 1, start: '09:00', end: '09:50' },
      { id: 'b', subjectId: 's', weekday: 2, start: '09:00', end: '09:50', validTo: '2026-09-01' },
      { id: 'c', subjectId: 's', weekday: 3, start: '09:00', end: '09:50', validFrom: '2027-01-01' },
    ];
    const fresh: ClassSlot[] = [{ id: 'n', subjectId: 's', weekday: 4, start: '10:00', end: '10:50' }];
    expect(mergeTimetable(old, fresh, new Set(), '2026-12-19', '2026-12-18')).toEqual(fresh);
    const merged = mergeTimetable(old, fresh, new Set(['a']), '2026-12-19', '2026-12-18');
    expect(merged.map((s) => [s.id, s.validFrom ?? null, s.validTo ?? null])).toEqual([
      ['a', null, '2026-12-18'],
      ['b', null, '2026-09-01'],
      ['n', '2026-12-19', null],
    ]);
  });

  it('fills a long lab with periods when no single classes cover its later hours', () => {
    const p = periodsFromClasses([
      { start: '09:00', end: '09:50' },
      { start: '09:50', end: '10:40' },
      { start: '13:30', end: '14:20' },
      { start: '13:30', end: '16:00' },
    ]);
    expect(p.filter((x) => !x.isBreak).map((x) => `${x.start}-${x.end}`)).toEqual(['09:00-09:50', '09:50-10:40', '13:30-14:20', '14:20-15:10', '15:10-16:00']);
    const d = toDraft({ ...photo, classes: [{ day: 'Fri', start: '13:30', end: '16:00', subject: 'DBL', room: '' }, { day: 'Mon', start: '13:30', end: '14:20', subject: 'OS', room: '' }] }, []);
    expect(planSave(d, [], id).slots.find((s) => s.weekday === 5)!.end).toBe('16:00');
  });
});

describe('codes repeated as names', () => {
  it('drops a code that is just the name again, and still links its classes', () => {
    const d = toDraft(
      {
        readable: true,
        note: '',
        subjects: [{ name: 'DBMS LAB', code: 'DBMS LAB', type: 'lab' }],
        classes: [{ day: 'Mon', start: '13:30', end: '16:00', subject: 'DBMS LAB', room: 'Lab-3' }],
      },
      [],
    );
    expect(d.subjects[0]!.code).toBe('');
    expect(d.classes[0]!.subject).toBe(d.subjects[0]!.key);
  });
});

describe('a time the photo reader could not make out', () => {
  it('opens for checking, in reading order, with the time flagged', () => {
    const cls = (day: 'Mon' | 'Tue', start: string, end: string, subject: string) => ({ day, start, end, subject, room: '' });
    const d = toDraft(
      { readable: true, note: '', subjects: [{ name: 'OS', code: '', type: 'theory' }], classes: [cls('Tue', '09:00', '09:50', 'OS'), cls('Mon', '?2start', '?2end', 'OS'), cls('Mon', '10:00', '10:50', 'OS')] },
      [],
    );
    expect(d.classes.map((c) => c.start)).toEqual(['?2start', '10:00', '09:00']);
    expect([...draftIssues(d).values()]).toEqual(['bad-time']);
  });
});

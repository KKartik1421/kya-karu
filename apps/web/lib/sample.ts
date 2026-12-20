'use client';

/**
 * "Try with sample data": a realistic current semester plus past ones, so the
 * founder (and new students) can see every screen working before entering their own data.
 */
import { addDays, DEFAULT_PERIODS, generateSessions, nationalHolidayEntries, sameDayInYear, weekdayOf, type ExamSchedule, type IsoDate } from '@kyakaru/core/calendar';
import { sessionKey } from '@kyakaru/core/attendance';
import { EMPTY_DATA, SUBJECT_COLORS, type AppData, type ClassSlot, type PastSemester, type SemesterSnapshot, type Subject } from './store';

type SubjectSeed = readonly [id: string, name: string, code: string, type?: Subject['type']];

const SEM4: SubjectSeed[] = [
  ['dbms', 'Database Management Systems', 'DBMS'],
  ['os', 'Operating Systems', 'OS'],
  ['maths', 'Discrete Mathematics', 'MATHS'],
  ['cn', 'Computer Networks', 'CN'],
  ['dbms-lab', 'DBMS Lab', 'DB LAB', 'lab'],
];
const SEM3: SubjectSeed[] = [
  ['ds', 'Data Structures', 'DS'],
  ['coa', 'Computer Organisation', 'COA'],
  ['prob', 'Probability & Statistics', 'PROB'],
  ['oop', 'Object Oriented Programming', 'OOP'],
  ['ds-lab', 'Data Structures Lab', 'DS LAB', 'lab'],
];
const SEM2: SubjectSeed[] = [
  ['m2', 'Engineering Maths II', 'M2'],
  ['phy', 'Engineering Physics', 'PHY'],
  ['bee', 'Basic Electrical Engg.', 'BEE'],
  ['c', 'Programming in C', 'C'],
  ['phy-lab', 'Physics Lab', 'PHY LAB', 'lab'],
];

function semester(
  name: string,
  start: IsoDate,
  lastTeachingDay: IsoDate,
  seeds: readonly SubjectSeed[],
  markUntil: IsoDate,
  /** Every Nth class of that subject is bunked: lower = more bunks. */
  skipEvery: readonly number[],
): SemesterSnapshot {
  const subjects: Subject[] = seeds.map(([id, n, code, type = 'theory'], i) => ({
    id,
    name: n,
    code,
    type,
    color: SUBJECT_COLORS[i % SUBJECT_COLORS.length]!,
    ...(type === 'lab' ? { minPercent: 80 } : {}),
  }));
  const [a, b, c, d, lab] = seeds.map((s) => s[0]) as [string, string, string, string, string];
  const s = (id: string, subjectId: string, weekday: ClassSlot['weekday'], st: string, en: string, extra: Partial<ClassSlot> = {}): ClassSlot => ({
    id,
    subjectId,
    weekday,
    start: st,
    end: en,
    ...extra,
  });
  const slots: ClassSlot[] = [
    s('mon-1', a, 1, '09:00', '09:50', { room: 'LT-2' }),
    s('mon-2', b, 1, '09:50', '10:40', { room: 'LT-2' }),
    s('mon-3', c, 1, '10:50', '11:40'),
    s('mon-5', lab, 1, '13:30', '16:00', { room: 'Lab 3' }),
    s('tue-1', d, 2, '09:00', '09:50'),
    s('tue-2', a, 2, '09:50', '10:40'),
    s('tue-3', b, 2, '10:50', '11:40'),
    s('tue-4', c, 2, '11:40', '12:30'),
    s('wed-1', b, 3, '09:00', '09:50'),
    s('wed-3', d, 3, '10:50', '11:40'),
    s('wed-4', a, 3, '11:40', '12:30'),
    s('thu-1', c, 4, '09:00', '09:50'),
    s('thu-2', d, 4, '09:50', '10:40'),
    s('thu-3', a, 4, '10:50', '11:40'),
    s('fri-1', b, 5, '09:00', '09:50'),
    s('fri-2', c, 5, '09:50', '10:40'),
    s('fri-3', d, 5, '10:50', '11:40'),
    s('sat-1', a, 6, '09:00', '09:50'),
    s('sat-2', b, 6, '09:50', '10:40'),
  ];
  const settings = { name, start, lastTeachingDay, minPercent: 75, saturdays: '2nd-4th-off', reserve: 2, excused: 'excluded' } as const;
  const sessions = generateSessions(
    { semesterStart: start, lastTeachingDay, saturdays: settings.saturdays },
    nationalHolidayEntries([Number(start.slice(0, 4)), Number(lastTeachingDay.slice(0, 4))]),
    slots,
  );
  const index = new Map(seeds.map((x, i) => [x[0], i]));
  const seen = new Map<string, number>();
  const marks: Record<string, 'attended' | 'missed' | 'cancelled'> = {};
  sessions
    .filter((x) => x.date < markUntil)
    .forEach((x, i) => {
      const n = (seen.get(x.subjectId) ?? 0) + 1;
      seen.set(x.subjectId, n);
      const every = skipEvery[index.get(x.subjectId) ?? 0] ?? 9;
      marks[sessionKey(x.date, x.slotId)] = i % 23 === 7 ? 'cancelled' : n % every === 0 ? 'missed' : 'attended';
    });
  return { semester: settings, subjects, periods: DEFAULT_PERIODS, slots, entries: [], holidayOverrides: {}, marks };
}

/** End-sem and mid-sem ranges in a past semester's calendar: the student's own exam record. */
function withExams(snap: SemesterSnapshot, endAfter: number, endDays: number): SemesterSnapshot {
  const { start, lastTeachingDay } = snap.semester;
  return {
    ...snap,
    entries: [
      ...snap.entries,
      { id: 'sample-mid', from: addDays(start, 52), to: addDays(start, 56), kind: 'exam-period', name: 'Mid sem exams', source: 'manual' },
      { id: 'sample-end', from: addDays(lastTeachingDay, endAfter), to: addDays(lastTeachingDay, endAfter + endDays), kind: 'exam-period', name: 'End sem exams', source: 'manual' },
    ],
  };
}

/** A senior's end-sem date sheet from last year (sent on WhatsApp), lined up with its last class day. */
function seniorsSchedule(lastTeachingDay: IsoDate): ExamSchedule {
  const anchor = addDays(lastTeachingDay, -364);
  const at = [7, 9, 12, 14, 16];
  return {
    id: 'sample-seniors',
    label: 'Seniors’ end-sem (last year)',
    source: 'senior',
    kind: 'end',
    anchor,
    papers: SEM4.slice(0, 5).map(([, name], i) => ({ date: addDays(anchor, at[i]!), subject: name, time: i === 4 ? '14:00-17:00' : '10:00-13:00' })),
    nextStart: addDays(anchor, 16 + 52),
  };
}

/** A local holiday marked last year a few days ahead, so Bunty asks about it again (ADR 0030). */
function withLocalHoliday(snap: SemesterSnapshot, today: IsoDate): SemesterSnapshot {
  let k = 2;
  while (k < 6 && [0, 6].includes(weekdayOf(addDays(today, k)))) k++;
  const date = sameDayInYear(addDays(today, k), Number(today.slice(0, 4)) - 1);
  return { ...snap, entries: [...snap.entries, { id: 'sample-local', from: date, to: date, kind: 'holiday', name: 'Shaheed Mela (local)', source: 'manual', local: true }] };
}

function past(id: string, snap: SemesterSnapshot): PastSemester {
  return { id, name: snap.semester.name, start: snap.semester.start, end: snap.semester.lastTeachingDay, minPercent: 75, snapshot: snap };
}

export function sampleData(today: IsoDate): AppData {
  const start = addDays(today, -49);
  const current = semester('Semester 4', start, addDays(today, 70), SEM4, today, [9, 3, 6, 8, 12]);
  const s3Start = addDays(start, -175);
  const s3 = semester('Semester 3', s3Start, addDays(s3Start, 120), SEM3, addDays(s3Start, 121), [5, 7, 3, 8, 12]);
  const s2Start = addDays(s3Start, -175);
  const s2 = semester('Semester 2', s2Start, addDays(s2Start, 120), SEM2, addDays(s2Start, 121), [11, 6, 10, 12, 14]);
  const s1Start = addDays(s2Start, -175);
  const s1: PastSemester = {
    id: 'sample-sem-1',
    name: 'Semester 1',
    start: s1Start,
    end: addDays(s1Start, 120),
    minPercent: 75,
    totals: { attended: 412, held: 468 },
  };
  return {
    ...EMPTY_DATA,
    ...current,
    history: [s1, past('sample-sem-2', withLocalHoliday(withExams(s2, 8, 10), today)), past('sample-sem-3', withExams(s3, 6, 9))],
    exams: [seniorsSchedule(addDays(today, 70))],
  };
}

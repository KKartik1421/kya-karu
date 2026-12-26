'use client';

/** Everything the attendance screens derive from stored data. All maths is from @kyakaru/core. */
import { useMemo } from 'react';
import {
  generateSessions,
  nationalHolidayEntries,
  type CalendarEntry,
  type CalendarRules,
  type IsoDate,
  type PlannedSession,
} from '@kyakaru/core/calendar';
import {
  sessionKey,
  attendanceInputs,
  attendanceTrend,
  leaveSessions,
  overallInput,
  unmarkedPast,
  targetPercent,
  withPlannedLeave,
  type AttendanceInput,
  type TrendPoint,
} from '@kyakaru/core/attendance';
import { addDays } from '@kyakaru/core/calendar';
import { EMPTY_DATA, type AppData, type DutyDays, type PastSemester, type Subject, type TeacherLeave } from './store';

/** Today's date on this device, as YYYY-MM-DD (local time, not UTC). */
export function localToday(d = new Date()): IsoDate {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function semesterYears(data: AppData): number[] {
  if (!data.semester) return [];
  const from = Number(data.semester.start.slice(0, 4));
  const to = Number(data.semester.lastTeachingDay.slice(0, 4));
  const years: number[] = [];
  for (let y = from; y <= to; y++) years.push(y);
  return years;
}

export function calendarRules(data: AppData): CalendarRules | null {
  const s = data.semester;
  if (!s || s.lastTeachingDay < s.start) return null;
  return { semesterStart: s.start, lastTeachingDay: s.lastTeachingDay, saturdays: s.saturdays };
}

/** Built-in holidays (as switched by the student) + the college's and manual entries. */
export function allEntries(data: AppData): CalendarEntry[] {
  return [...nationalHolidayEntries(semesterYears(data), data.holidayOverrides), ...data.entries];
}

/** What the college requires for this subject. A lenient professor checks nothing, so it's the student's own aim (ADR 0057). */
export function subjectMin(data: AppData, subject: Subject): number {
  if (subject.relaxed) return lenientAim(subject);
  return subject.minPercent ?? data.semester?.minPercent ?? 75;
}

/** A lenient subject's own aim (ADR 0057): 0 means "whenever I like", and Bunty never nags. */
export function lenientAim(subject: Subject): number {
  return subject.relaxedTarget ?? 0;
}

/** What the student plans to for this subject (ADR 0021): a target set on the subject, their overall target, or the college minimum. */
export function subjectTarget(data: AppData, subject: Subject): number {
  if (subject.relaxed) return lenientAim(subject);
  return subject.target ?? targetPercent(data.ideal, subjectMin(data, subject));
}

/**
 * Per-subject rules for core: the student's target as the line, plus any mid-semester baseline.
 * A lenient subject with an aim is planned to that aim; with none, it's never a problem (ADR 0057).
 */
export function subjectRules(data: AppData) {
  return data.subjects.map((s) => ({
    subjectId: s.id,
    minPercent: subjectTarget(data, s),
    ...(s.baseline ? { baseline: s.baseline } : {}),
    ...(s.relaxed && lenientAim(s) === 0 ? { relaxed: true } : {}),
  }));
}

/** Subjects that count toward the overall %: a lenient professor's subject is always its own thing (ADR 0057). */
export function countsInOverall(s: Subject): boolean {
  return !s.relaxed;
}

/** Classes over (ADR 0057): the syllabus is done, so this subject's numbers are final. */
export function isEnded(s: Subject | undefined, today: IsoDate): boolean {
  return !!s?.endedOn && s.endedOn <= today;
}

/** The teacher leaves that cover a subject on a date (ADR 0057). */
export function teacherLeaveOn(data: AppData, subjectId: string, date: IsoDate): TeacherLeave | undefined {
  return (data.teacherLeaves ?? []).find((l) => l.from <= date && date <= l.to && l.subjectIds.includes(subjectId));
}

/** Every teacher leave touching a date, for the day view's note. */
export function teacherLeavesOn(data: AppData, date: IsoDate): TeacherLeave[] {
  return (data.teacherLeaves ?? []).filter((l) => l.from <= date && date <= l.to);
}

/**
 * The student's changes to single classes (ADR 0057), applied to the timetable's classes:
 * a swapped slot counts for the subject actually taught; a subject's classes stop after its
 * syllabus ended; a teacher's classes don't happen while they're on leave.
 */
export function withClassChanges(sessions: PlannedSession[], data: AppData): PlannedSession[] {
  const swaps = data.swaps ?? {};
  const ids = new Set(data.subjects.map((s) => s.id));
  const ended = new Map(data.subjects.filter((s) => s.endedOn).map((s) => [s.id, s.endedOn!]));
  const leaves = data.teacherLeaves ?? [];
  if (Object.keys(swaps).length === 0 && ended.size === 0 && leaves.length === 0) return sessions;
  return sessions.flatMap((s) => {
    const taught = swaps[sessionKey(s.date, s.slotId)];
    const subjectId = taught && ids.has(taught) ? taught : s.subjectId;
    const end = ended.get(subjectId);
    if (end && s.date > end) return [];
    if (leaves.some((l) => l.from <= s.date && s.date <= l.to && l.subjectIds.includes(subjectId))) return [];
    return [subjectId === s.subjectId ? s : { ...s, subjectId }];
  });
}

/** The subject the timetable has in a slot, before any swap: for "OS, instead of DBMS". */
export function swappedFrom(data: AppData, s: PlannedSession): string | undefined {
  const key = sessionKey(s.date, s.slotId);
  if (!data.swaps?.[key]) return undefined;
  const slot = data.slots.find((x) => x.id === s.slotId);
  return slot && slot.subjectId !== s.subjectId ? slot.subjectId : undefined;
}

/** The per-subject numbers that make up the overall %. */
export function overallSubjectInputs(data: AppData, inputs: Readonly<Record<string, AttendanceInput>>): Record<string, AttendanceInput> {
  return Object.fromEntries(data.subjects.filter(countsInOverall).flatMap((s) => (inputs[s.id] ? [[s.id, inputs[s.id]!]] : [])));
}

export function collegeMin(data: AppData): number {
  return data.semester?.minPercent ?? 75;
}

export function overallTarget(data: AppData): number {
  return targetPercent(data.ideal, collegeMin(data));
}

/** Session id for an extra class (ADR 0042). */
export const extraSlotId = (id: string) => `extra-${id}`;

/** Adds one-off extra classes to the timetable's sessions, in date and time order. */
export function withExtraClasses(sessions: PlannedSession[], data: AppData): PlannedSession[] {
  const extra = (data.extraClasses ?? [])
    .filter((x) => data.subjects.some((s) => s.id === x.subjectId) && (!data.semester || (x.date >= data.semester.start && x.date <= data.semester.lastTeachingDay)))
    .map((x): PlannedSession => ({ date: x.date, slotId: extraSlotId(x.id), subjectId: x.subjectId, start: x.start, end: x.end, weight: x.weight ?? 1 }));
  if (extra.length === 0) return sessions;
  return [...sessions, ...extra].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}

export interface AttendanceModel {
  readonly ready: boolean;
  readonly rules: CalendarRules | null;
  readonly entries: CalendarEntry[];
  readonly sessions: PlannedSession[];
  /** The numbers as they are today: use these for every %. */
  readonly inputs: Record<string, AttendanceInput>;
  readonly overall: AttendanceInput | null;
  /** Coming classes on workshop / duty days (ADR 0061) and how the college will count them. */
  readonly granted: readonly { readonly session: PlannedSession; readonly as: 'attended' | 'missed' | 'cancelled' }[];
  /** `sessions` without those: the classes there's still something to decide about. */
  readonly open: PlannedSession[];
  /** `inputs` with the granted classes already counted; the base for all planning. */
  readonly base: Record<string, AttendanceInput>;
  /** Classes inside the student's saved leaves, from today on, not marked yet. */
  readonly planned: PlannedSession[];
  /** `base` with those classes counted as bunked: use these for safe bunks and suggestions. */
  readonly planInputs: Record<string, AttendanceInput>;
  readonly planOverall: AttendanceInput | null;
}

export function buildModel(data: AppData, today: IsoDate): AttendanceModel {
  const rules = calendarRules(data);
  const entries = allEntries(data);
  if (!rules || data.subjects.length === 0 || data.slots.length === 0) {
    return { ready: false, rules, entries, sessions: [], inputs: {}, overall: null, granted: [], open: [], base: {}, planned: [], planInputs: {}, planOverall: null };
  }
  const sessions = withClassChanges(withExtraClasses(generateSessions(rules, entries, data.slots), data), data);
  const inputs = attendanceInputs(
    sessions,
    data.marks,
    // Inputs carry the student's target: safe bunks and Bunty's suggestions plan to it.
    subjectRules(data),
    today,
    data.semester?.excused ?? 'excluded',
  );
  const policy = data.semester?.excused ?? 'excluded';
  const granted = (data.duties?.length ? sessions : []).flatMap((session) => {
    if (session.date < today || data.marks[sessionKey(session.date, session.slotId)]) return [];
    const duty = dutyOn(data, session.date);
    if (!duty) return [];
    return [{ session, as: duty.credit === 'attended' ? ('attended' as const) : policy === 'excluded' ? ('cancelled' as const) : policy }];
  });
  const given = new Set(granted.map((g) => g.session));
  const open = granted.length ? sessions.filter((s) => !given.has(s)) : sessions;
  const base = { ...inputs };
  for (const { session: s, as } of granted) {
    const i = base[s.subjectId];
    if (!i || i.remaining < s.weight) continue;
    base[s.subjectId] = { ...i, attended: i.attended + (as === 'attended' ? s.weight : 0), held: i.held + (as === 'cancelled' ? 0 : s.weight), remaining: i.remaining - s.weight };
  }
  const seen = new Set<string>();
  const planned = (data.leaves ?? [])
    .flatMap((l) => leaveSessions(open, data.marks, l, today))
    .filter((s) => (seen.has(`${s.date}|${s.slotId}`) ? false : (seen.add(`${s.date}|${s.slotId}`), true)));
  const planInputs = planned.length ? withPlannedLeave(base, planned) : base;
  return {
    ready: true,
    rules,
    entries,
    sessions,
    inputs,
    overall: overallInput(overallSubjectInputs(data, inputs), overallTarget(data)),
    granted,
    open,
    base,
    planned,
    planInputs,
    planOverall: overallInput(overallSubjectInputs(data, planInputs), overallTarget(data)),
  };
}

/**
 * Inputs for planning one day: saved leave counted as bunked, except that
 * day's own classes, which the day planner decides itself.
 */
export function planningInputs(model: AttendanceModel, date: IsoDate): Record<string, AttendanceInput> {
  if (!model.planned.some((s) => s.date !== date)) return model.base;
  return withPlannedLeave(model.base, model.planned.filter((s) => s.date !== date));
}

/** The workshop / duty days a date falls in, if any (ADR 0061). */
export function dutyOn(data: AppData, date: IsoDate): DutyDays | undefined {
  return (data.duties ?? []).find((d) => d.from <= date && date <= d.to);
}

/** Chill mode (ADR 0061): no numbers, no nagging. */
export function isChill(data: AppData, today: IsoDate): boolean {
  return !!data.chill && !(data.chill.until && data.chill.until <= today);
}

/** Classes before `before` with no mark, leaving out those the student's portal numbers already cover. */
export function pastUnmarked(model: AttendanceModel, data: AppData, before: IsoDate): PlannedSession[] {
  const from = new Map(data.subjects.filter((s) => s.baseline).map((s) => [s.id, s.baseline!.asOf]));
  return unmarkedPast(model.sessions, data.marks, before).filter((s) => s.date >= (from.get(s.subjectId) ?? s.date));
}

/** The saved leave a date falls in, if any. */
export function leaveOn(data: AppData, date: IsoDate) {
  return (data.leaves ?? []).find((l) => l.from <= date && date <= l.to);
}

export function useModel(data: AppData, today: IsoDate): AttendanceModel {
  return useMemo(() => buildModel(data, today), [data, today]);
}

/** One semester on the year / all-semesters graph. */
export interface SemesterSummary {
  readonly id: string;
  readonly name: string;
  readonly start: IsoDate;
  readonly end: IsoDate;
  readonly minPercent: number;
  readonly attended: number;
  readonly held: number;
  readonly percent: number | null;
  /** Running overall % by day; empty for hand-entered semesters. */
  readonly points: readonly TrendPoint[];
  readonly current: boolean;
  readonly handEntered: boolean;
  /** Archived by itself after its final last day: nothing can be changed. */
  readonly locked?: boolean;
}

function summariseData(data: AppData, asOf: IsoDate): { attended: number; held: number; points: TrendPoint[] } {
  const model = buildModel(data, asOf);
  if (!model.ready) return { attended: 0, held: 0, points: [] };
  const rules = data.subjects.map((s) => ({ subjectId: s.id, minPercent: subjectMin(data, s), ...(s.baseline ? { baseline: s.baseline } : {}) }));
  const counted = new Set(data.subjects.filter(countsInOverall).map((s) => s.id));
  const trend = attendanceTrend(model.sessions.filter((s) => counted.has(s.subjectId)), data.marks, rules, asOf, data.semester?.excused ?? 'excluded');
  const totals = overallInput(overallSubjectInputs(data, model.inputs), data.semester?.minPercent ?? 75);
  return { attended: totals.attended, held: totals.held, points: [...trend.overall] };
}

export function pastSummary(p: PastSemester): SemesterSummary {
  const base = { id: p.id, name: p.name, start: p.start, end: p.end, minPercent: p.minPercent, current: false, ...(p.locked ? { locked: true } : {}) };
  if (p.snapshot) {
    const s = summariseData({ ...EMPTY_DATA, ...p.snapshot }, addDays(p.end, 1));
    return { ...base, ...s, percent: s.held ? (100 * s.attended) / s.held : null, handEntered: false };
  }
  const attended = p.totals?.attended ?? 0;
  const held = p.totals?.held ?? 0;
  return { ...base, attended, held, percent: held ? (100 * attended) / held : null, points: [], handEntered: true };
}

/** Every semester, oldest first, the current one last. */
export function allSemesters(data: AppData, today: IsoDate): SemesterSummary[] {
  const past = [...data.history].sort((a, b) => a.start.localeCompare(b.start)).map(pastSummary);
  const s = data.semester;
  if (!s) return past;
  const cur = summariseData(data, today);
  return [
    ...past,
    {
      id: 'current',
      name: s.name,
      start: s.start,
      end: s.lastTeachingDay,
      minPercent: s.minPercent,
      ...cur,
      percent: cur.held ? (100 * cur.attended) / cur.held : null,
      current: true,
      handEntered: false,
    },
  ];
}

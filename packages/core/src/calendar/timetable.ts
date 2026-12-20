/**
 * Timetable helpers for the setup screens: period timings (the college's time
 * slots), time maths and clash detection. Pure functions.
 */
import { compareDates, type Weekday } from './dates';
import type { TimetableSlot } from './types';

/** One period in the college's day, e.g. P1 09:00–09:50. */
export interface Period {
  readonly id: string;
  readonly start: string;
  readonly end: string;
  /** e.g. "P1", "Lunch". */
  readonly label?: string;
  /** Breaks show in the grid but can't hold a class. */
  readonly isBreak?: boolean;
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTime(t: string): boolean {
  return TIME.test(t);
}

/** "09:50" → 590. */
export function toMinutes(t: string): number {
  const m = TIME.exec(t);
  if (!m) throw new RangeError(`not a HH:MM time: ${t}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** 590 → "09:50". */
export function fromMinutes(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 24 * 60) throw new RangeError(`minutes out of range: ${minutes}`);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** "14:20" → "2:20 PM", the way Indian students read a timetable. */
export function to12h(t: string): string {
  const m = toMinutes(t);
  const h = Math.floor(m / 60);
  const suffix = h < 12 ? 'AM' : 'PM';
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m % 60).padStart(2, '0')} ${suffix}`;
}

/** A typical Indian college day: 50-minute periods, short break, lunch. Students edit it. */
export const DEFAULT_PERIODS: readonly Period[] = [
  { id: 'p1', label: 'P1', start: '09:00', end: '09:50' },
  { id: 'p2', label: 'P2', start: '09:50', end: '10:40' },
  { id: 'b1', label: 'Break', start: '10:40', end: '10:50', isBreak: true },
  { id: 'p3', label: 'P3', start: '10:50', end: '11:40' },
  { id: 'p4', label: 'P4', start: '11:40', end: '12:30' },
  { id: 'l1', label: 'Lunch', start: '12:30', end: '13:30', isBreak: true },
  { id: 'p5', label: 'P5', start: '13:30', end: '14:20' },
  { id: 'p6', label: 'P6', start: '14:20', end: '15:10' },
  { id: 'p7', label: 'P7', start: '15:10', end: '16:00' },
];

export type PeriodIssue =
  | { readonly kind: 'bad-time'; readonly periodId: string }
  | { readonly kind: 'ends-before-start'; readonly periodId: string }
  | { readonly kind: 'overlap'; readonly periodIds: readonly [string, string] };

/** Problems with a set of periods, for showing inline in the editor. Empty = all good. */
export function periodIssues(periods: readonly Period[]): PeriodIssue[] {
  const issues: PeriodIssue[] = [];
  const valid: Period[] = [];
  for (const p of periods) {
    if (!isValidTime(p.start) || !isValidTime(p.end)) issues.push({ kind: 'bad-time', periodId: p.id });
    else if (toMinutes(p.end) <= toMinutes(p.start)) issues.push({ kind: 'ends-before-start', periodId: p.id });
    else valid.push(p);
  }
  const sorted = [...valid].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const cur = sorted[i]!;
    if (toMinutes(cur.start) < toMinutes(prev.end)) issues.push({ kind: 'overlap', periodIds: [prev.id, cur.id] });
  }
  return issues;
}

/** Periods in time order. */
export function sortPeriods(periods: readonly Period[]): Period[] {
  return [...periods].sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
}

/** A new period right after the last one, same length (default 50 min). */
export function nextPeriod(periods: readonly Period[], id: string): Period {
  const sorted = sortPeriods(periods.filter((p) => isValidTime(p.start) && isValidTime(p.end)));
  const last = sorted.at(-1);
  const length = last ? toMinutes(last.end) - toMinutes(last.start) : 50;
  const start = last ? toMinutes(last.end) : 9 * 60;
  const end = Math.min(start + length, 23 * 60 + 59);
  const count = periods.filter((p) => !p.isBreak).length;
  return { id, label: `P${count + 1}`, start: fromMinutes(Math.min(start, 23 * 60 + 58)), end: fromMinutes(end) };
}

function windowsOverlap(a: TimetableSlot, b: TimetableSlot): boolean {
  const aFrom = a.validFrom ?? '1900-01-01';
  const aTo = a.validTo ?? '9999-12-31';
  const bFrom = b.validFrom ?? '1900-01-01';
  const bTo = b.validTo ?? '9999-12-31';
  return compareDates(aFrom, bTo) <= 0 && compareDates(bFrom, aTo) <= 0;
}

/** Pairs of classes that overlap in time on the same weekday (while both are valid). */
export function slotClashes(slots: readonly TimetableSlot[]): Array<readonly [TimetableSlot, TimetableSlot]> {
  const clashes: Array<readonly [TimetableSlot, TimetableSlot]> = [];
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i]!;
      const b = slots[j]!;
      if (a.weekday !== b.weekday || !windowsOverlap(a, b)) continue;
      if (toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end)) clashes.push([a, b]);
    }
  }
  return clashes;
}

/** The periods a class covers (a 3-hour lab covers 3). */
export function periodsCovered(periods: readonly Period[], start: string, end: string): Period[] {
  const s = toMinutes(start);
  const e = toMinutes(end);
  return sortPeriods(periods).filter((p) => !p.isBreak && toMinutes(p.start) >= s && toMinutes(p.end) <= e);
}

/** Classes for one weekday, in time order. */
export function slotsOn(slots: readonly TimetableSlot[], weekday: Weekday): TimetableSlot[] {
  return slots.filter((s) => s.weekday === weekday).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
}

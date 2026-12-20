/**
 * Numbers for the semester graph (Phase 1 spec §4.6): attendance % over time,
 * attendance rate week by week, the rate needed from here to finish at an
 * ideal %, and where the semester ends if the student keeps going like this.
 * All pure; the screen only draws them.
 */
import type { IsoDate } from '../calendar/dates';
import { addDays, compareDates, weekdayOf } from '../calendar/dates';
import type { PlannedSession } from '../calendar/types';
import { sessionKey, type Marks, type SubjectRule } from './records';
import type { AttendanceInput, ExcusedPolicy } from './types';

export interface TrendPoint {
  readonly date: IsoDate;
  readonly attended: number;
  readonly held: number;
  /** Running attendance % up to and including this date. */
  readonly percent: number;
}

export interface Trend {
  readonly overall: readonly TrendPoint[];
  readonly bySubject: Readonly<Record<string, readonly TrendPoint[]>>;
}

/** How one marked session counts: [attended units, held units], or null if it doesn't count. */
function counts(mark: Marks[string] | undefined, weight: number, excused: ExcusedPolicy): readonly [number, number] | null {
  switch (mark) {
    case 'attended':
      return [weight, weight];
    case 'missed':
      return [0, weight];
    case 'excused':
      return excused === 'attended' ? [weight, weight] : excused === 'missed' ? [0, weight] : null;
    default:
      return null;
  }
}

/**
 * Running attendance %, one point per day that had a marked class, up to `today`.
 * Starts from each subject's mid-semester baseline when there is one.
 */
export function attendanceTrend(
  sessions: readonly PlannedSession[],
  marks: Marks,
  subjects: readonly SubjectRule[],
  today: IsoDate,
  excused: ExcusedPolicy = 'excluded',
): Trend {
  const totals = new Map<string, { attended: number; held: number }>();
  const ruleOf = new Map(subjects.map((s) => [s.subjectId, s]));
  for (const s of subjects) totals.set(s.subjectId, { attended: s.baseline?.attended ?? 0, held: s.baseline?.held ?? 0 });

  const bySubject: Record<string, TrendPoint[]> = Object.fromEntries(subjects.map((s) => [s.subjectId, []]));
  const overall: TrendPoint[] = [];
  const sorted = [...sessions].filter((s) => compareDates(s.date, today) <= 0).sort((a, b) => compareDates(a.date, b.date));

  let i = 0;
  while (i < sorted.length) {
    const date = sorted[i]!.date;
    const touched = new Set<string>();
    for (; i < sorted.length && sorted[i]!.date === date; i++) {
      const s = sorted[i]!;
      const rule = ruleOf.get(s.subjectId);
      if (!rule || (rule.baseline && compareDates(s.date, rule.baseline.asOf) < 0)) continue;
      const c = counts(marks[sessionKey(s.date, s.slotId)], s.weight, excused);
      if (!c) continue;
      const t = totals.get(s.subjectId)!;
      t.attended += c[0];
      t.held += c[1];
      touched.add(s.subjectId);
    }
    if (touched.size === 0) continue;
    for (const id of touched) {
      const t = totals.get(id)!;
      bySubject[id]!.push({ date, attended: t.attended, held: t.held, percent: (100 * t.attended) / t.held });
    }
    let attended = 0;
    let held = 0;
    for (const t of totals.values()) {
      attended += t.attended;
      held += t.held;
    }
    if (held > 0) overall.push({ date, attended, held, percent: (100 * attended) / held });
  }
  return { overall, bySubject };
}

export interface WeekRate {
  /** Monday of the week. */
  readonly weekStart: IsoDate;
  readonly attended: number;
  readonly held: number;
  /** Share of that week's classes attended, 0–100; null if no class counted that week. */
  readonly rate: number | null;
}

/** Monday of the week a date falls in. */
export function weekStartOf(date: IsoDate): IsoDate {
  return addDays(date, -((weekdayOf(date) + 6) % 7));
}

/** Attendance rate for each week from `from` to `to`, optionally for one subject. */
export function weeklyRates(
  sessions: readonly PlannedSession[],
  marks: Marks,
  from: IsoDate,
  to: IsoDate,
  options: { readonly subjectId?: string; readonly excused?: ExcusedPolicy } = {},
): WeekRate[] {
  const weeks = new Map<IsoDate, { attended: number; held: number }>();
  for (let w = weekStartOf(from); compareDates(w, to) <= 0; w = addDays(w, 7)) weeks.set(w, { attended: 0, held: 0 });
  for (const s of sessions) {
    if (options.subjectId && s.subjectId !== options.subjectId) continue;
    if (compareDates(s.date, from) < 0 || compareDates(s.date, to) > 0) continue;
    const c = counts(marks[sessionKey(s.date, s.slotId)], s.weight, options.excused ?? 'excluded');
    if (!c) continue;
    const w = weeks.get(weekStartOf(s.date))!;
    w.attended += c[0];
    w.held += c[1];
  }
  return [...weeks.entries()].map(([weekStart, w]) => ({
    weekStart,
    attended: w.attended,
    held: w.held,
    rate: w.held > 0 ? (100 * w.attended) / w.held : null,
  }));
}

export interface Pace {
  /** Units still to attend out of what's left to finish at the target. 0 if already guaranteed. */
  readonly mustAttend: number;
  /**
   * Share of remaining classes to attend, 0–100, to finish exactly at the target.
   * null when there are no classes left; above 100 means the target can't be reached.
   */
  readonly requiredRate: number | null;
  readonly reachable: boolean;
}

/** What it takes to finish the semester at `targetPercent`. Integer maths (100·A ≥ t·H). */
export function paceFor(input: AttendanceInput, targetPercent: number): Pace {
  const { attended: a, held: h, remaining: r } = input;
  // Smallest x with 100(a + x) ≥ t(h + r).
  const mustAttend = Math.max(0, Math.ceil((targetPercent * (h + r) - 100 * a) / 100));
  return {
    mustAttend,
    requiredRate: r > 0 ? (100 * mustAttend) / r : null,
    reachable: mustAttend <= r,
  };
}

/** End-of-semester % if the student keeps attending at `ratePercent` of remaining classes. */
export function projectFinal(input: AttendanceInput, ratePercent: number): number | null {
  const total = input.held + input.remaining;
  if (total === 0) return null;
  return (100 * (input.attended + (ratePercent / 100) * input.remaining)) / total;
}

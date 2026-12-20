/**
 * Leave planner (Phase 1 spec §4.6): "I want to go home from 20 to 24 Oct" and
 * "how many days can I take off this month?". Everything is worked out from the
 * same A / H / R numbers as the rest of the app; the UI only shows the result.
 */
import { compareDates, type IsoDate } from '../calendar/dates';
import type { PlannedSession } from '../calendar/types';
import { afterSkipping, summarise } from './maths';
import { sessionKey, type Marks } from './records';
import type { AttendanceInput, AttendanceSummary } from './types';

export interface DateRange {
  readonly from: IsoDate;
  readonly to: IsoDate;
}

/**
 * The classes a leave would make the student miss: sessions inside the range,
 * from today on, that aren't marked yet. Past or already-marked classes are
 * history, not something a leave can change.
 */
export function leaveSessions(sessions: readonly PlannedSession[], marks: Marks, range: DateRange, today: IsoDate): PlannedSession[] {
  return sessions.filter(
    (s) =>
      compareDates(s.date, range.from) >= 0 &&
      compareDates(s.date, range.to) <= 0 &&
      compareDates(s.date, today) >= 0 &&
      !marks[sessionKey(s.date, s.slotId)],
  );
}

/** Units per subject for a list of sessions. */
export function unitsBySubject(sessions: readonly PlannedSession[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sessions) out[s.subjectId] = (out[s.subjectId] ?? 0) + s.weight;
  return out;
}

/**
 * - `safe`: still comfortably above the target afterwards
 * - `reserve`: fine, but it eats into the emergency bunks
 * - `below`: under the target when the student is back; can still finish above it by attending
 * - `danger`: can no longer finish the semester at the target, even attending everything after
 * - `relaxed`: lenient professor (ADR 0024), never a problem
 */
export type LeaveStatus = 'safe' | 'reserve' | 'below' | 'danger' | 'relaxed';

export interface LeaveSubjectImpact {
  readonly subjectId: string;
  /** Classes of this subject the leave misses. */
  readonly classes: number;
  readonly units: number;
  readonly before: AttendanceSummary;
  /** As if every class in the leave was bunked. */
  readonly after: AttendanceSummary;
  readonly status: LeaveStatus;
}

export type LeaveVerdict = 'go' | 'careful' | 'risky';

export interface LeaveImpact {
  /** Dates in the leave that have classes, in order. */
  readonly days: readonly IsoDate[];
  readonly classes: number;
  readonly units: number;
  /** Subjects the leave touches, worst first. */
  readonly subjects: readonly LeaveSubjectImpact[];
  readonly overallBefore: AttendanceSummary;
  readonly overallAfter: AttendanceSummary;
  /** `risky` if any subject is in danger, `careful` if any is below the target or eats the reserve, else `go`. */
  readonly verdict: LeaveVerdict;
}

export interface LeaveOptions {
  /** Emergency bunks to keep per subject (default 2, as in `suggest`). */
  readonly reserve?: number;
  /** Subjects counted in the overall % (default: all of `inputs`). */
  readonly overallSubjects?: readonly string[];
  /** The overall target (default: the first subject's, or 75). */
  readonly overallMinPercent?: number;
}

const ORDER: Record<LeaveStatus, number> = { danger: 0, below: 1, reserve: 2, safe: 3, relaxed: 4 };

function statusFor(input: AttendanceInput, after: AttendanceSummary, reserve: number): LeaveStatus {
  if (input.relaxed) return 'relaxed';
  if (!after.recoverable) return 'danger';
  if (!after.meetsMinimum) return 'below';
  if (after.safeSkips < reserve) return 'reserve';
  return 'safe';
}

function sumInputs(inputs: readonly AttendanceInput[], minPercent: number): AttendanceInput {
  let attended = 0;
  let held = 0;
  let remaining = 0;
  for (const i of inputs) {
    attended += i.attended;
    held += i.held;
    remaining += i.remaining;
  }
  return { attended, held, remaining, minPercent };
}

/**
 * What missing `missed` (from `leaveSessions`) does to every subject.
 * `inputs` are the numbers as of today: `remaining` must include the missed classes.
 */
export function leaveImpact(
  inputs: Readonly<Record<string, AttendanceInput>>,
  missed: readonly PlannedSession[],
  options: LeaveOptions = {},
): LeaveImpact {
  const reserve = options.reserve ?? 2;
  const units = unitsBySubject(missed);
  const counts: Record<string, number> = {};
  for (const s of missed) counts[s.subjectId] = (counts[s.subjectId] ?? 0) + 1;

  const after: Record<string, AttendanceInput> = { ...inputs };
  const subjects: LeaveSubjectImpact[] = [];
  for (const [subjectId, u] of Object.entries(units)) {
    const input = inputs[subjectId];
    if (!input) throw new RangeError(`no attendance numbers for subject "${subjectId}"`);
    const next = afterSkipping(input, u);
    after[subjectId] = next;
    const afterSummary = summarise(next);
    subjects.push({ subjectId, classes: counts[subjectId] ?? 0, units: u, before: summarise(input), after: afterSummary, status: statusFor(input, afterSummary, reserve) });
  }
  subjects.sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.after.safeSkips - b.after.safeSkips || b.units - a.units);

  const ids = options.overallSubjects ?? Object.keys(inputs);
  const min = options.overallMinPercent ?? Object.values(inputs)[0]?.minPercent ?? 75;
  const overallBefore = summarise(sumInputs(ids.flatMap((id) => (inputs[id] ? [inputs[id]!] : [])), min));
  const overallAfter = summarise(sumInputs(ids.flatMap((id) => (after[id] ? [after[id]!] : [])), min));

  const verdict: LeaveVerdict = subjects.some((s) => s.status === 'danger') ? 'risky' : subjects.some((s) => s.status === 'reserve' || s.status === 'below') ? 'careful' : 'go';
  return {
    days: [...new Set(missed.map((s) => s.date))].sort(compareDates),
    classes: missed.length,
    units: missed.reduce((n, s) => n + s.weight, 0),
    subjects,
    overallBefore,
    overallAfter,
    verdict,
  };
}

export interface DaysOffResult {
  /** The suggested days off, in date order. */
  readonly dates: readonly IsoDate[];
  /** Class days in the range that are still open (unmarked, today or later). */
  readonly classDays: number;
  /** The plan for those days, worked through `leaveImpact`. */
  readonly impact: LeaveImpact;
}

/**
 * "How many days can I take off?": picks whole class days in `range` to skip so
 * that every subject keeps its target and its emergency reserve. Lighter days
 * (fewer classes) are taken first; a heavy day is skipped only if it still fits.
 * A good plan, not guaranteed the largest possible: the result is checked, never guessed.
 */
export function bestDaysOff(
  inputs: Readonly<Record<string, AttendanceInput>>,
  sessions: readonly PlannedSession[],
  marks: Marks,
  range: DateRange,
  today: IsoDate,
  options: LeaveOptions = {},
): DaysOffResult {
  const reserve = options.reserve ?? 2;
  const open = leaveSessions(sessions, marks, range, today);
  const byDay = new Map<IsoDate, PlannedSession[]>();
  for (const s of open) byDay.set(s.date, [...(byDay.get(s.date) ?? []), s]);

  const weight = (list: readonly PlannedSession[]) => list.reduce((n, s) => n + s.weight, 0);
  const candidates = [...byDay.entries()].sort(([da, a], [db, b]) => weight(a) - weight(b) || compareDates(da, db));

  // Units already given away, per subject.
  const used: Record<string, number> = {};
  const chosen: IsoDate[] = [];
  for (const [date, list] of candidates) {
    const extra = unitsBySubject(list);
    const fits = Object.entries(extra).every(([id, u]) => {
      const input = inputs[id];
      if (!input) return false;
      if (input.relaxed) return true;
      return summarise(input).safeSkips - (used[id] ?? 0) - u >= reserve;
    });
    if (!fits) continue;
    for (const [id, u] of Object.entries(extra)) used[id] = (used[id] ?? 0) + u;
    chosen.push(date);
  }
  chosen.sort(compareDates);
  const missed = open.filter((s) => chosen.includes(s.date));
  return { dates: chosen, classDays: byDay.size, impact: leaveImpact(inputs, missed, options) };
}

/**
 * Inputs with planned leave already counted as bunked, so suggestions and
 * "safe bunks" plan around a trip the student has saved. The current % is not
 * affected: use the original inputs for that.
 */
export function withPlannedLeave(
  inputs: Readonly<Record<string, AttendanceInput>>,
  planned: readonly PlannedSession[],
): Record<string, AttendanceInput> {
  const out: Record<string, AttendanceInput> = { ...inputs };
  for (const [id, u] of Object.entries(unitsBySubject(planned))) {
    const input = inputs[id];
    if (!input) continue;
    out[id] = afterSkipping(input, Math.min(u, input.remaining));
  }
  return out;
}

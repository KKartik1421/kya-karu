/**
 * Part-day planning (Phase 1 spec §4.3): a day with 4 classes doesn't have to
 * be all-or-nothing. The student picks which classes to attend and which to
 * skip; `planDay` shows what that does to every subject, and `recommendDay`
 * suggests a combination.
 */
import { afterAttending, afterSkipping, suggest, summarise } from './maths';
import type { AttendanceInput, AttendanceSummary, Suggestion } from './types';

export type Choice = 'attend' | 'skip';

/** One of today's classes, in time order. */
export interface DayClass {
  readonly id: string;
  readonly subjectId: string;
  /** Attendance units; default 1. */
  readonly weight?: number;
  /** Flagged by the student (test, viva, submission). */
  readonly important?: boolean;
}

/** Each subject's numbers before today's classes. `remaining` must include today's classes. */
export type SubjectInputs = Readonly<Record<string, AttendanceInput>>;

export interface SubjectOutcome {
  readonly subjectId: string;
  readonly before: AttendanceSummary;
  readonly after: AttendanceSummary;
  /** Below the minimum now, or can no longer reach it by semester end (never for relaxed subjects). */
  readonly inDanger: boolean;
  /** Fine before this plan, in danger after it: the plan's main warning. */
  readonly newlyInDanger: boolean;
}

export interface DayPlanResult {
  readonly subjects: readonly SubjectOutcome[];
  readonly attendedUnits: number;
  readonly skippedUnits: number;
}

function inputFor(subjects: SubjectInputs, subjectId: string): AttendanceInput {
  const input = subjects[subjectId];
  if (!input) throw new RangeError(`no attendance numbers for subject "${subjectId}"`);
  return input;
}

function danger(s: AttendanceSummary): boolean {
  return !s.meetsMinimum || !s.recoverable;
}

/** What a chosen attend/skip plan for today does to each subject involved. */
export function planDay(
  subjects: SubjectInputs,
  classes: readonly DayClass[],
  choices: Readonly<Record<string, Choice>>,
): DayPlanResult {
  const state = new Map<string, AttendanceInput>();
  let attendedUnits = 0;
  let skippedUnits = 0;

  for (const c of classes) {
    const choice = choices[c.id];
    if (choice !== 'attend' && choice !== 'skip') throw new RangeError(`no choice given for class "${c.id}"`);
    const weight = c.weight ?? 1;
    const current = state.get(c.subjectId) ?? inputFor(subjects, c.subjectId);
    if (choice === 'attend') {
      state.set(c.subjectId, afterAttending(current, weight));
      attendedUnits += weight;
    } else {
      state.set(c.subjectId, afterSkipping(current, weight));
      skippedUnits += weight;
    }
  }

  const outcomes = [...state.entries()].map(([subjectId, after]): SubjectOutcome => {
    const before = summarise(inputFor(subjects, subjectId));
    const afterSummary = summarise(after);
    // A lenient professor's subject is never "in danger", whatever its %.
    const relaxed = after.relaxed === true;
    const inDanger = !relaxed && danger(afterSummary);
    return { subjectId, before, after: afterSummary, inDanger, newlyInDanger: inDanger && !danger(before) };
  });

  return { subjects: outcomes, attendedUnits, skippedUnits };
}

export interface ClassRecommendation extends Suggestion {
  readonly classId: string;
  readonly subjectId: string;
  /** Skip only `can-skip` classes; `your-call` and `must-go` are attended by default. */
  readonly recommend: Choice;
}

export interface DayRecommendation {
  readonly classes: readonly ClassRecommendation[];
  /** Every class today is comfortably skippable: take the whole day off rather than going for one lecture. */
  readonly wholeDayOff: boolean;
  /** The recommended plan, worked through `planDay`. */
  readonly plan: DayPlanResult;
}

/**
 * Suggests which of today's classes to skip. Classes are taken in time order,
 * and a skip earlier in the day counts against the same subject later in the day.
 */
export function recommendDay(
  subjects: SubjectInputs,
  classes: readonly DayClass[],
  options: { readonly reserve?: number } = {},
): DayRecommendation {
  const state = new Map<string, AttendanceInput>();
  const recs: ClassRecommendation[] = [];

  for (const c of classes) {
    const weight = c.weight ?? 1;
    const current = state.get(c.subjectId) ?? inputFor(subjects, c.subjectId);
    const s = suggest(current, {
      weight,
      ...(options.reserve !== undefined ? { reserve: options.reserve } : {}),
      ...(c.important ? { important: true } : {}),
    });
    const recommend: Choice = s.verdict === 'can-skip' ? 'skip' : 'attend';
    state.set(c.subjectId, recommend === 'skip' ? afterSkipping(current, weight) : afterAttending(current, weight));
    recs.push({ ...s, classId: c.id, subjectId: c.subjectId, recommend });
  }

  const choices = Object.fromEntries(recs.map((r) => [r.classId, r.recommend]));
  return {
    classes: recs,
    wholeDayOff: recs.length > 0 && recs.every((r) => r.recommend === 'skip'),
    plan: planDay(subjects, classes, choices),
  };
}


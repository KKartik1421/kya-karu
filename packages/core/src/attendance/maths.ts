/**
 * Attendance maths (Phase 1 spec §4.4). Pure functions, no I/O.
 *
 * Every comparison uses whole numbers: the minimum is stored as a whole
 * percent `m`, and "A/H ≥ m/100" is checked as `100·A ≥ m·H`. Floating-point
 * is only used to *display* a percentage, never to decide anything.
 */
import type {
  AttendanceInput,
  AttendanceSummary,
  ExcusedPolicy,
  Session,
  Suggestion,
} from './types';

function assertUnits(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a whole number ≥ 0, got ${value}`);
  }
}

function validate(input: AttendanceInput): void {
  assertUnits('attended', input.attended);
  assertUnits('held', input.held);
  assertUnits('remaining', input.remaining);
  if (input.attended > input.held) {
    throw new RangeError(`attended (${input.attended}) cannot exceed held (${input.held})`);
  }
  if (!Number.isInteger(input.minPercent) || input.minPercent < 0 || input.minPercent > 100) {
    throw new RangeError(`minPercent must be a whole number 0–100, got ${input.minPercent}`);
  }
}

/** Attendance %, or `null` when nothing has been held yet. For display only. */
export function percent(attended: number, held: number): number | null {
  return held === 0 ? null : (100 * attended) / held;
}

/** `attended / held ≥ minPercent / 100`, in integers. True when nothing has been held. */
export function meetsMinimum(attended: number, held: number, minPercent: number): boolean {
  return 100 * attended >= minPercent * held;
}

/**
 * Units the student can still miss and end the semester at or above the minimum:
 * the largest `s` (0 ≤ s ≤ R) with `100·(A + R − s) ≥ m·(H + R)`, i.e.
 * `min(R, floor((100·(A + R) − m·(H + R)) / 100))`, never below 0.
 *
 * The cap at R matters: with a big surplus (say 30/30 and 2 classes left) the
 * uncapped formula says 8, but you can't skip classes that don't exist.
 */
export function safeSkips(input: AttendanceInput): number {
  validate(input);
  const { attended: a, held: h, remaining: r, minPercent: m } = input;
  const slack = 100 * (a + r) - m * (h + r);
  return slack <= 0 ? 0 : Math.min(r, Math.floor(slack / 100));
}

/**
 * Units to attend in a row to reach the minimum now:
 * the smallest `k` with `100·(A + k) ≥ m·(H + k)`, i.e. `ceil((m·H − 100·A) / (100 − m))`.
 * 0 if already at the minimum; `null` if impossible (m = 100 and something was missed).
 */
export function classesToRecover(input: AttendanceInput): number | null {
  validate(input);
  const { attended: a, held: h, minPercent: m } = input;
  const deficit = m * h - 100 * a;
  if (deficit <= 0) return 0;
  if (m === 100) return null;
  return Math.ceil(deficit / (100 - m));
}

/** Whether attending every remaining class gets the student to the minimum by semester end. */
export function isRecoverable(input: AttendanceInput): boolean {
  validate(input);
  const { attended: a, held: h, remaining: r, minPercent: m } = input;
  return meetsMinimum(a + r, h + r, m);
}

/** All the Phase 1 numbers for one subject (or overall). */
export function summarise(input: AttendanceInput): AttendanceSummary {
  validate(input);
  const { attended: a, held: h, remaining: r, minPercent: m } = input;
  return {
    percent: percent(a, h),
    meetsMinimum: meetsMinimum(a, h, m),
    bestPossiblePercent: percent(a + r, h + r),
    safeSkips: safeSkips(input),
    classesToRecover: classesToRecover(input),
    recoverable: isRecoverable(input),
  };
}

/**
 * The input as it would be after skipping `units` of the remaining classes
 * (skip-impact simulation): they become held but not attended.
 */
export function afterSkipping(input: AttendanceInput, units: number): AttendanceInput {
  validate(input);
  assertUnits('units', units);
  if (units > input.remaining) {
    throw new RangeError(`cannot skip ${units} units, only ${input.remaining} remain`);
  }
  return { ...input, held: input.held + units, remaining: input.remaining - units };
}

/** The input after attending `units` of the remaining classes. */
export function afterAttending(input: AttendanceInput, units: number): AttendanceInput {
  validate(input);
  assertUnits('units', units);
  if (units > input.remaining) {
    throw new RangeError(`cannot attend ${units} units, only ${input.remaining} remain`);
  }
  return {
    ...input,
    attended: input.attended + units,
    held: input.held + units,
    remaining: input.remaining - units,
  };
}

/** Adds up marked sessions into attended / held units. Unmarked and cancelled sessions don't count. */
export function tally(
  sessions: readonly Session[],
  excused: ExcusedPolicy = 'excluded',
): { attended: number; held: number } {
  let attended = 0;
  let held = 0;
  for (const s of sessions) {
    const w = s.weight ?? 1;
    if (!Number.isInteger(w) || w < 1) {
      throw new RangeError(`session weight must be a whole number ≥ 1, got ${w}`);
    }
    const status = s.status === 'excused' ? excusedAs(excused) : s.status;
    if (status === 'attended') {
      attended += w;
      held += w;
    } else if (status === 'missed') {
      held += w;
    }
  }
  return { attended, held };
}

function excusedAs(policy: ExcusedPolicy): 'attended' | 'missed' | 'cancelled' {
  return policy === 'excluded' ? 'cancelled' : policy;
}

export interface SuggestOptions {
  /** Attendance units this class counts as. Default 1. */
  readonly weight?: number;
  /** Skips kept back for emergencies and never suggested (spec §4.5). Default 2. */
  readonly reserve?: number;
  /** The student flagged it (test, viva, submission). */
  readonly important?: boolean;
}

/**
 * Go / skip suggestion for one upcoming class (spec §4.5), first version:
 * - must-go:   flagged important, below the minimum now, or skipping would leave
 *              too few classes to finish at the minimum
 * - your-call: the skip is safe but eats into the emergency reserve
 * - can-skip:  the reserve is still intact after the skip
 *
 * `input.remaining` must include this class.
 */
export function suggest(input: AttendanceInput, options: SuggestOptions = {}): Suggestion {
  validate(input);
  const weight = options.weight ?? 1;
  const reserve = options.reserve ?? 2;
  assertUnits('reserve', reserve);
  if (!Number.isInteger(weight) || weight < 1) {
    throw new RangeError(`weight must be a whole number ≥ 1, got ${weight}`);
  }
  if (weight > input.remaining) {
    throw new RangeError(`remaining (${input.remaining}) must include this class (weight ${weight})`);
  }

  const safeSkipsAfterSkip = safeSkips(input) - weight;

  if (options.important) return { verdict: 'must-go', reason: 'important', safeSkipsAfterSkip };
  if (input.relaxed) return { verdict: 'can-skip', reason: 'relaxed', safeSkipsAfterSkip };
  if (!meetsMinimum(input.attended, input.held, input.minPercent)) {
    return { verdict: 'must-go', reason: 'below-minimum', safeSkipsAfterSkip };
  }
  if (safeSkipsAfterSkip < 0) return { verdict: 'must-go', reason: 'no-safe-skips', safeSkipsAfterSkip };
  if (safeSkipsAfterSkip < reserve) {
    return { verdict: 'your-call', reason: 'uses-reserve', safeSkipsAfterSkip };
  }
  return { verdict: 'can-skip', reason: 'comfortable', safeSkipsAfterSkip };
}

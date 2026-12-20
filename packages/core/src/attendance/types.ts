/**
 * Attendance types (Phase 1 spec, docs/phases/phase-1-attendance.md §3–4).
 *
 * All counts are in **units**: a session of weight 3 (e.g. a 3-hour lab that
 * the college counts as 3 classes) contributes 3 units.
 */

/**
 * What happened to one class session.
 * "Extra" classes are not a status: they are sessions with `extra: true`
 * that are then attended or missed like any other.
 */
export type SessionStatus = 'attended' | 'missed' | 'cancelled' | 'excused' | 'unmarked';

export interface Session {
  readonly status: SessionStatus;
  /** Attendance units this session counts as. Whole number ≥ 1; default 1. */
  readonly weight?: number;
  /** Added outside the timetable. Counts like a normal session. */
  readonly extra?: boolean;
}

/**
 * How the college treats excused sessions (medical / duty leave):
 * - `attended`: counted as held and attended
 * - `excluded`: not counted at all (like a cancelled class)
 * - `missed`:   counted as held but not attended
 */
export type ExcusedPolicy = 'attended' | 'excluded' | 'missed';

/** Everything the formulas need, for one subject or overall. */
export interface AttendanceInput {
  /** Units attended so far (A). */
  readonly attended: number;
  /** Units held so far (H): attended + missed, cancelled excluded. */
  readonly held: number;
  /** Units still scheduled from now to the last teaching day, after holidays (R). */
  readonly remaining: number;
  /** Minimum attendance as a whole percent, e.g. 75 (p = 0.75). */
  readonly minPercent: number;
  /**
   * The professor doesn't enforce attendance (ADR 0024). The numbers are still
   * computed and shown, but nothing is a must-go and Bunty doesn't warn.
   */
  readonly relaxed?: boolean;
}

export interface AttendanceSummary {
  /** Current attendance %, or `null` before any class has been held. */
  readonly percent: number | null;
  /** At or above the minimum right now (true while nothing has been held). */
  readonly meetsMinimum: boolean;
  /** Attendance % at semester end if every remaining class is attended. */
  readonly bestPossiblePercent: number | null;
  /** Units the student can still miss and finish the semester at or above the minimum. */
  readonly safeSkips: number;
  /**
   * Units to attend in a row to get back to the minimum now:
   * 0 if already there; `null` if it can never be reached (minimum is 100% and a class was missed).
   */
  readonly classesToRecover: number | null;
  /** Whether finishing at or above the minimum is still possible. */
  readonly recoverable: boolean;
}

export type Verdict = 'must-go' | 'your-call' | 'can-skip';

/** Machine-readable reason; the UI and the agent turn it into words. */
export type VerdictReason =
  | 'important'
  | 'below-minimum'
  | 'no-safe-skips'
  | 'uses-reserve'
  | 'comfortable'
  /** The professor doesn't check attendance for this subject. */
  | 'relaxed';

export interface Suggestion {
  readonly verdict: Verdict;
  readonly reason: VerdictReason;
  /** Safe skips left after skipping this class (negative means it would push the student below). */
  readonly safeSkipsAfterSkip: number;
}

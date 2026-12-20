/**
 * Turns the student's real data (generated sessions + what they marked +
 * any mid-semester starting numbers) into the A / H / R inputs the formulas need.
 */
import type { IsoDate } from '../calendar/dates';
import { compareDates } from '../calendar/dates';
import type { PlannedSession } from '../calendar/types';
import type { AttendanceInput, ExcusedPolicy, SessionStatus } from './types';

/** Key of one session in the marks map: `2027-01-04|slot-id`. */
export function sessionKey(date: IsoDate, slotId: string): string {
  return `${date}|${slotId}`;
}

/** What the student marked, by session key. Missing = not marked yet. */
export type Marks = Readonly<Record<string, Exclude<SessionStatus, 'unmarked'>>>;

export interface SubjectRule {
  readonly subjectId: string;
  readonly minPercent: number;
  /**
   * "I'm starting mid-semester": units attended / held before `asOf`, from the
   * college portal. Sessions before `asOf` are then ignored.
   */
  readonly baseline?: { readonly attended: number; readonly held: number; readonly asOf: IsoDate };
  /** The professor doesn't enforce attendance (ADR 0024). */
  readonly relaxed?: boolean;
}

/**
 * A / H / R per subject as of `today`:
 * - A, H: baseline + marked sessions (cancelled and unmarked don't count)
 * - R: unmarked sessions from today on (today's unmarked classes are still to come)
 */
export function attendanceInputs(
  sessions: readonly PlannedSession[],
  marks: Marks,
  subjects: readonly SubjectRule[],
  today: IsoDate,
  excused: ExcusedPolicy = 'excluded',
): Record<string, AttendanceInput> {
  const out: Record<string, AttendanceInput> = {};
  for (const subject of subjects) {
    let attended = subject.baseline?.attended ?? 0;
    let held = subject.baseline?.held ?? 0;
    let remaining = 0;
    for (const s of sessions) {
      if (s.subjectId !== subject.subjectId) continue;
      if (subject.baseline && compareDates(s.date, subject.baseline.asOf) < 0) continue;
      const mark = marks[sessionKey(s.date, s.slotId)];
      const status = mark === 'excused' ? (excused === 'excluded' ? 'cancelled' : excused) : mark;
      if (status === 'attended') {
        attended += s.weight;
        held += s.weight;
      } else if (status === 'missed') {
        held += s.weight;
      } else if (status === undefined && compareDates(s.date, today) >= 0) {
        remaining += s.weight;
      }
    }
    out[subject.subjectId] = { attended, held, remaining, minPercent: subject.minPercent, ...(subject.relaxed ? { relaxed: true } : {}) };
  }
  return out;
}

/** All subjects added together, for the overall number. */
export function overallInput(inputs: Readonly<Record<string, AttendanceInput>>, minPercent: number): AttendanceInput {
  let attended = 0;
  let held = 0;
  let remaining = 0;
  for (const i of Object.values(inputs)) {
    attended += i.attended;
    held += i.held;
    remaining += i.remaining;
  }
  return { attended, held, remaining, minPercent };
}

/** Past sessions the student hasn't marked yet (for the "you forgot to mark" nudge). */
export function unmarkedPast(sessions: readonly PlannedSession[], marks: Marks, today: IsoDate): PlannedSession[] {
  return sessions.filter((s) => compareDates(s.date, today) < 0 && !marks[sessionKey(s.date, s.slotId)]);
}

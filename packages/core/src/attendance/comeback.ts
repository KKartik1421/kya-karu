/**
 * Starting late (ADR 0061): a student who skipped the first weeks and now wants to attend.
 * How far they are, how many classes in a row bring them back, on which date, or honestly
 * that the target can't be reached any more. Same A / H / R numbers as everywhere else.
 */
import type { IsoDate } from '../calendar/dates';
import { afterSkipping, meetsMinimum, summarise } from './maths';
import type { AttendanceInput } from './types';

/** One class still to come, in date order. */
export interface ClassAhead {
  readonly date: IsoDate;
  readonly weight: number;
  /** Inside a saved trip: it will be missed. */
  readonly missed?: boolean;
}

export interface Comeback {
  readonly percent: number | null;
  /** `safe`: at the target now. `climbing`: gets there by attending. `out`: not possible this semester. */
  readonly status: 'safe' | 'climbing' | 'out';
  /** The % at semester end if everything from now on is attended (saved trips missed). */
  readonly best: number | null;
  /** Units to attend in a row to be back at the target; null when out of reach. */
  readonly inARow: number | null;
  /** The day the target is reached by attending every class; null when safe already or out of reach. */
  readonly backOn: IsoDate | null;
  readonly remaining: number;
  /** How many of the remaining units can still be missed by semester end. */
  readonly spare: number;
}

export function comeback(now: Pick<AttendanceInput, 'attended' | 'held' | 'minPercent'>, ahead: readonly ClassAhead[]): Comeback {
  const remaining = ahead.reduce((n, c) => n + c.weight, 0);
  const trips = ahead.reduce((n, c) => (c.missed ? n + c.weight : n), 0);
  const input: AttendanceInput = { attended: now.attended, held: now.held, minPercent: now.minPercent, remaining };
  const today = summarise(input);
  const end = summarise(afterSkipping(input, trips));
  const status = today.meetsMinimum ? 'safe' : end.recoverable ? 'climbing' : 'out';
  let backOn: IsoDate | null = null;
  if (status === 'climbing') {
    let a = input.attended;
    let h = input.held;
    for (const c of ahead) {
      h += c.weight;
      if (!c.missed) a += c.weight;
      if (meetsMinimum(a, h, input.minPercent)) {
        backOn = c.date;
        break;
      }
    }
  }
  return { percent: today.percent, status, best: end.bestPossiblePercent, inARow: status === 'out' ? null : today.classesToRecover, backOn, remaining, spare: end.safeSkips };
}

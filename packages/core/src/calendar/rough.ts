/**
 * A rough date: "2nd week of July". Students often don't know the exact last
 * class day early in the semester, so they can pick a week instead.
 */
import { addDays, type IsoDate } from './dates';

export type RoughWeek = 1 | 2 | 3 | 4 | 'last';

export interface RoughDate {
  /** YYYY-MM */
  readonly month: string;
  readonly week: RoughWeek;
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number) as [number, number];
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) throw new RangeError(`month must be YYYY-MM, got ${month}`);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * The days a rough week covers: week n is days 7n−6 … 7n (week 4 = 22–28);
 * "last" is the final seven days of the month.
 */
export function roughWeekRange(r: RoughDate): { from: IsoDate; to: IsoDate } {
  const dim = daysInMonth(r.month);
  if (r.week === 'last') return { from: `${r.month}-${String(dim - 6).padStart(2, '0')}`, to: `${r.month}-${String(dim).padStart(2, '0')}` };
  if (![1, 2, 3, 4].includes(r.week)) throw new RangeError(`week must be 1–4 or "last", got ${String(r.week)}`);
  const from = `${r.month}-${String(7 * r.week - 6).padStart(2, '0')}`;
  return { from, to: addDays(from, 6) };
}

/**
 * The last class day we count to for a rough date: the **first** day of that week.
 * Counting fewer classes left means fewer safe bunks, so the estimate never
 * promises a bunk the real calendar can't give.
 */
export function roughEndDate(r: RoughDate): IsoDate {
  return roughWeekRange(r).from;
}

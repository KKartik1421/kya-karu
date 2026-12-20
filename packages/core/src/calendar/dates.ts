/**
 * Calendar-date helpers. Dates are plain `YYYY-MM-DD` strings with no time or
 * time zone, so a day never shifts because of the phone's clock settings.
 * Arithmetic goes through a day number (days since 1970-01-01, via UTC).
 */

/** A calendar date, `YYYY-MM-DD`. */
export type IsoDate = string;

/** 0 = Sunday … 6 = Saturday (same as JavaScript's `getUTCDay`). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/** Days since 1970-01-01. Throws on anything that isn't a real calendar date. */
export function toDayNumber(date: IsoDate): number {
  const m = ISO.exec(date);
  if (!m) throw new RangeError(`not a YYYY-MM-DD date: ${date}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    throw new RangeError(`not a real date: ${date}`);
  }
  return ms / MS_PER_DAY;
}

export function fromDayNumber(day: number): IsoDate {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromDayNumber(toDayNumber(date) + days);
}

export function weekdayOf(date: IsoDate): Weekday {
  return new Date(toDayNumber(date) * MS_PER_DAY).getUTCDay() as Weekday;
}

/** Which occurrence of its weekday in the month this date is: 1st, 2nd … 5th. */
export function weekOfMonth(date: IsoDate): number {
  return Math.ceil(Number(date.slice(8, 10)) / 7);
}

/** Negative if a is before b, 0 if the same day, positive if after. */
export function compareDates(a: IsoDate, b: IsoDate): number {
  return toDayNumber(a) - toDayNumber(b);
}

/** Every date from `from` to `to`, both included. Empty if `to` is before `from`. */
export function eachDay(from: IsoDate, to: IsoDate): IsoDate[] {
  const start = toDayNumber(from);
  const end = toDayNumber(to);
  const days: IsoDate[] = [];
  for (let d = start; d <= end; d++) days.push(fromDayNumber(d));
  return days;
}

/** Whether `date` lies within `from`–`to`, both included. */
export function isWithin(date: IsoDate, from: IsoDate, to: IsoDate): boolean {
  const d = toDayNumber(date);
  return d >= toDayNumber(from) && d <= toDayNumber(to);
}

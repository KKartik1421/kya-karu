/**
 * Local holidays (spec §4.2, founder 2026-12-19): some state-government colleges close for
 * days that are on no national list (a district mela, a local deity's festival). The student
 * marks one once; from the next year Bunty asks "Is it a local holiday again?" in the week
 * before the same date, and the answer decides whether the day is off.
 */
import { addDays, compareDates, toDayNumber, type IsoDate } from './dates';

/** A day (or a few days) the student marked as a local holiday in some year. */
export interface LocalHolidayRecord {
  readonly name: string;
  readonly from: IsoDate;
  readonly to: IsoDate;
}

export interface LocalHolidayAsk {
  /** Stable for one holiday in one year, for remembering the answer. */
  readonly key: string;
  readonly name: string;
  /** When it was last a local holiday. */
  readonly was: LocalHolidayRecord;
  /** The same dates this year. */
  readonly from: IsoDate;
  readonly to: IsoDate;
  /** 0 = today. */
  readonly daysAway: number;
}

export interface LocalAskOptions {
  /** How many days before the date Bunty starts asking. Default 7. */
  readonly ahead?: number;
  /** Answers already given, by `key`. */
  readonly answered?: Readonly<Record<string, unknown>>;
  /** Days already in the calendar: no need to ask about a day that's already off. */
  readonly alreadyOff?: (date: IsoDate) => boolean;
}

/** The same month and day in `year` (29 Feb becomes 28 Feb in other years). */
export function sameDayInYear(date: IsoDate, year: number): IsoDate {
  const md = date.slice(5);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return `${year}-${md === '02-29' && !leap ? '02-28' : md}`;
}

const keyOf = (r: LocalHolidayRecord, year: number) => `${r.name.trim().toLowerCase()}|${r.from.slice(5)}@${year}`;

/**
 * Local holidays from earlier years whose date comes round within the next `ahead` days
 * (today included), most recent record per holiday, soonest first.
 */
export function localHolidayAsks(records: readonly LocalHolidayRecord[], today: IsoDate, options: LocalAskOptions = {}): LocalHolidayAsk[] {
  const ahead = options.ahead ?? 7;
  const thisYear = Number(today.slice(0, 4));
  // The latest year each holiday (by name and month-day) was marked.
  const latest = new Map<string, LocalHolidayRecord>();
  for (const r of records) {
    const id = `${r.name.trim().toLowerCase()}|${r.from.slice(5)}`;
    const seen = latest.get(id);
    if (!seen || compareDates(r.from, seen.from) > 0) latest.set(id, r);
  }

  const asks: LocalHolidayAsk[] = [];
  for (const r of latest.values()) {
    const length = toDayNumber(r.to) - toDayNumber(r.from);
    for (const year of [thisYear, thisYear + 1]) {
      const from = sameDayInYear(r.from, year);
      const daysAway = toDayNumber(from) - toDayNumber(today);
      if (daysAway < 0 || daysAway > ahead) continue;
      // Only ask about a later year than the one it was marked in.
      if (year <= Number(r.from.slice(0, 4))) continue;
      const key = keyOf(r, year);
      if (options.answered && key in options.answered) continue;
      if (options.alreadyOff?.(from)) continue;
      asks.push({ key, name: r.name, was: r, from, to: addDays(from, length), daysAway });
    }
  }
  return asks.sort((a, b) => a.daysAway - b.daysAway || a.name.localeCompare(b.name));
}

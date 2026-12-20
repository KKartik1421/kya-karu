import type { IsoDate } from '../dates';

export type Religion = 'National' | 'Hindu' | 'Muslim' | 'Christian' | 'Sikh' | 'Jain' | 'Buddhist' | 'Parsi' | 'Regional';

/**
 * - `gazetted`: a holiday almost every college observes; on by default
 * - `restricted`: a major festival some colleges/states close for; a suggestion the student ticks
 * - `observance`: widely celebrated but rarely a college holiday; a suggestion, off by default
 */
export type HolidayType = 'gazetted' | 'restricted' | 'observance';

export interface NationalHoliday {
  readonly date: IsoDate;
  /** As printed in the source, e.g. "Tuesday"; checked against the real calendar in tests. */
  readonly weekday: string;
  readonly name: string;
  readonly religion: Religion;
  readonly type: HolidayType;
  /** Moon-sighting festival: the date can move by a day. */
  readonly mayShift?: boolean;
}

export interface NationalHolidayList {
  readonly year: number;
  /** ISO 3166-1 alpha-2. India first (ADR 0014). */
  readonly country: 'IN';
  readonly source: string;
  readonly holidays: readonly NationalHoliday[];
}

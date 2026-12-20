/**
 * Built-in Indian holiday and festival lists, one file per year (ADR 0014, 0016).
 * Yearly task: add next year's list from a popular Indian calendar (docs/05-workflows.md).
 */
import type { CalendarEntry } from '../types';
import { INDIA_2026 } from './india-2026';
import { INDIA_2027 } from './india-2027';
import type { NationalHoliday, NationalHolidayList } from './types';

export type { HolidayType, NationalHoliday, NationalHolidayList, Religion } from './types';

export const NATIONAL_HOLIDAY_LISTS: readonly NationalHolidayList[] = [INDIA_2026, INDIA_2027];

/** The built-in list for a year, or undefined if we don't have it yet. */
export function nationalHolidayList(year: number): NationalHolidayList | undefined {
  return NATIONAL_HOLIDAY_LISTS.find((l) => l.year === year);
}

/** Stable id for a built-in holiday, used to switch it on/off: `2027-10-29:diwali`. */
export function holidayId(h: NationalHoliday): string {
  return `${h.date}:${h.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

/** All built-in holidays and festivals for the given years. */
export function builtInHolidays(years: readonly number[]): NationalHoliday[] {
  return years.flatMap((y) => [...(nationalHolidayList(y)?.holidays ?? [])]);
}

/** Whether a built-in holiday counts as a day off unless the student changes it. */
export function isOnByDefault(h: NationalHoliday): boolean {
  return h.type === 'gazetted';
}

/**
 * Built-in holidays as calendar entries. By default only gazetted ones;
 * `overrides` maps a `holidayId` to on/off as the student chose.
 */
export function nationalHolidayEntries(
  years: readonly number[],
  overrides: Readonly<Record<string, boolean>> = {},
): CalendarEntry[] {
  return builtInHolidays(years)
    .filter((h) => overrides[holidayId(h)] ?? isOnByDefault(h))
    .map(
      (h): CalendarEntry => ({
        from: h.date,
        to: h.date,
        kind: 'holiday',
        name: h.name,
        source: h.type === 'gazetted' ? 'national' : 'state',
        ...(h.mayShift ? { mayShift: true } : {}),
      }),
    );
}

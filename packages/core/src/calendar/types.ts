import type { IsoDate, Weekday } from './dates';

/**
 * Which Saturdays are off. Indian colleges commonly use one of these.
 * Sunday is always off.
 */
export type SaturdayRule = 'all-working' | 'all-off' | '2nd-4th-off' | '1st-3rd-off';

export interface CalendarRules {
  /** First teaching day of the semester. */
  readonly semesterStart: IsoDate;
  /** Last teaching day (exams and vacation come after). */
  readonly lastTeachingDay: IsoDate;
  readonly saturdays: SaturdayRule;
}

export type CalendarEntryKind =
  /** A day or range with no classes: festival, national holiday, "college closed". */
  | 'holiday'
  /** Mid-sem / end-sem / practical exams: no regular classes. */
  | 'exam-period'
  /** A break: Diwali break, winter vacation. */
  | 'vacation'
  /** A day declared working, e.g. a compensatory Saturday. */
  | 'working-day';

/**
 * Where an entry came from. Later sources override earlier ones (ADR 0014):
 * national < state < college < manual.
 */
export type CalendarSource = 'national' | 'state' | 'college' | 'manual';

export interface CalendarEntry {
  readonly from: IsoDate;
  /** Same as `from` for a single day. */
  readonly to: IsoDate;
  readonly kind: CalendarEntryKind;
  readonly name: string;
  readonly source: CalendarSource;
  /** For a working day: whose timetable to follow (e.g. "Saturday follows Monday"). */
  readonly followsWeekday?: Weekday;
  /** Moon-sighting festivals whose date can move by a day (Id, Muharram, Milad-un-Nabi). */
  readonly mayShift?: boolean;
}

export type DayStatus =
  | 'working'
  | 'declared-working'
  | 'weekly-off'
  | 'holiday'
  | 'exam-period'
  | 'vacation'
  | 'outside-semester';

export interface DayInfo {
  readonly date: IsoDate;
  readonly status: DayStatus;
  /** True for `working` and `declared-working`. */
  readonly isWorkingDay: boolean;
  /** Whose weekday timetable runs that day; null when there are no classes. */
  readonly timetableWeekday: Weekday | null;
  /** The calendar entry that decided this day, if any. */
  readonly entry?: CalendarEntry;
}

/** A repeating weekly class from the student's timetable. */
export interface TimetableSlot {
  readonly id: string;
  readonly subjectId: string;
  readonly weekday: Weekday;
  /** `HH:MM`, 24-hour. */
  readonly start: string;
  readonly end: string;
  /** Attendance units this class counts as (a 3-hour lab may count as 3). Default 1. */
  readonly weight?: number;
  /** The slot only applies within these dates (timetable changed mid-semester). */
  readonly validFrom?: IsoDate;
  readonly validTo?: IsoDate;
}

/** One class that will happen (or happened) on a specific date. */
export interface PlannedSession {
  readonly date: IsoDate;
  readonly slotId: string;
  readonly subjectId: string;
  readonly start: string;
  readonly end: string;
  readonly weight: number;
}

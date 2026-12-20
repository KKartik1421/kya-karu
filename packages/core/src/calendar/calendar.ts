/**
 * Working days and class sessions (Phase 1 spec §4.2b). Pure functions.
 *
 * How one day is decided:
 * 1. Outside semester start … last teaching day → `outside-semester`.
 * 2. Calendar entries covering the day: the one from the highest-ranked source
 *    wins (national < state < college < manual). On a tie the shorter entry
 *    wins (a single declared working day inside a vacation beats the vacation);
 *    on a further tie, a day off beats a working day.
 * 3. No entry → Sunday is off; Saturday follows the Saturday rule; else working.
 */
import { compareDates, eachDay, isWithin, toDayNumber, weekdayOf, weekOfMonth, type IsoDate } from './dates';
import type {
  CalendarEntry,
  CalendarRules,
  CalendarSource,
  DayInfo,
  PlannedSession,
  SaturdayRule,
  TimetableSlot,
} from './types';

const SOURCE_RANK: Record<CalendarSource, number> = { national: 0, state: 1, college: 2, manual: 3 };

function validateRules(rules: CalendarRules): void {
  if (compareDates(rules.lastTeachingDay, rules.semesterStart) < 0) {
    throw new RangeError(`last teaching day ${rules.lastTeachingDay} is before semester start ${rules.semesterStart}`);
  }
}

function validateEntry(e: CalendarEntry): void {
  if (compareDates(e.to, e.from) < 0) throw new RangeError(`calendar entry "${e.name}" ends before it starts`);
}

function length(e: CalendarEntry): number {
  return toDayNumber(e.to) - toDayNumber(e.from);
}

/** Picks the entry that decides a day, per the rules above. */
function deciding(entries: readonly CalendarEntry[]): CalendarEntry | undefined {
  let best: CalendarEntry | undefined;
  for (const e of entries) {
    if (!best) {
      best = e;
      continue;
    }
    const byRank = SOURCE_RANK[e.source] - SOURCE_RANK[best.source];
    const byLength = length(best) - length(e); // shorter wins
    const offBeatsWorking = (best.kind === 'working-day' ? 1 : 0) - (e.kind === 'working-day' ? 1 : 0);
    if (byRank > 0 || (byRank === 0 && (byLength > 0 || (byLength === 0 && offBeatsWorking > 0)))) best = e;
  }
  return best;
}

function saturdayIsOff(rule: SaturdayRule, date: IsoDate): boolean {
  const n = weekOfMonth(date);
  switch (rule) {
    case 'all-working':
      return false;
    case 'all-off':
      return true;
    case '2nd-4th-off':
      return n === 2 || n === 4;
    case '1st-3rd-off':
      return n === 1 || n === 3;
  }
}

/** What kind of day `date` is in this semester. */
export function classifyDay(date: IsoDate, rules: CalendarRules, entries: readonly CalendarEntry[]): DayInfo {
  validateRules(rules);
  if (!isWithin(date, rules.semesterStart, rules.lastTeachingDay)) {
    return { date, status: 'outside-semester', isWorkingDay: false, timetableWeekday: null };
  }

  const covering = entries.filter((e) => {
    validateEntry(e);
    return isWithin(date, e.from, e.to);
  });
  const entry = deciding(covering);
  const weekday = weekdayOf(date);

  if (entry) {
    if (entry.kind === 'working-day') {
      return {
        date,
        status: 'declared-working',
        isWorkingDay: true,
        timetableWeekday: entry.followsWeekday ?? weekday,
        entry,
      };
    }
    return { date, status: entry.kind, isWorkingDay: false, timetableWeekday: null, entry };
  }

  if (weekday === 0 || (weekday === 6 && saturdayIsOff(rules.saturdays, date))) {
    return { date, status: 'weekly-off', isWorkingDay: false, timetableWeekday: null };
  }
  return { date, status: 'working', isWorkingDay: true, timetableWeekday: weekday };
}

/** Every day of the semester, classified. */
export function semesterDays(rules: CalendarRules, entries: readonly CalendarEntry[]): DayInfo[] {
  validateRules(rules);
  return eachDay(rules.semesterStart, rules.lastTeachingDay).map((d) => classifyDay(d, rules, entries));
}

export interface WorkingDaysSummary {
  /** Working days in the whole semester. */
  readonly total: number;
  /** Working days before `today`. */
  readonly done: number;
  /** Working days from `today` (included) to the last teaching day. */
  readonly left: number;
  /** Days off inside the semester, by reason. */
  readonly daysOff: Readonly<Record<'weekly-off' | 'holiday' | 'exam-period' | 'vacation', number>>;
}

/** "This semester has 87 working days; 41 are done, 46 left." */
export function workingDaysSummary(
  rules: CalendarRules,
  entries: readonly CalendarEntry[],
  today: IsoDate,
): WorkingDaysSummary {
  const days = semesterDays(rules, entries);
  const daysOff = { 'weekly-off': 0, holiday: 0, 'exam-period': 0, vacation: 0 };
  let total = 0;
  let done = 0;
  for (const d of days) {
    switch (d.status) {
      case 'working':
      case 'declared-working':
        total++;
        if (compareDates(d.date, today) < 0) done++;
        break;
      case 'outside-semester':
        break;
      default:
        daysOff[d.status]++;
    }
  }
  return { total, done, left: total - done, daysOff };
}

function slotApplies(slot: TimetableSlot, date: IsoDate): boolean {
  if (slot.validFrom && compareDates(date, slot.validFrom) < 0) return false;
  if (slot.validTo && compareDates(date, slot.validTo) > 0) return false;
  return true;
}

/**
 * Every class session in the semester: the timetable laid onto the real
 * working days. A declared working day runs the timetable of `followsWeekday`.
 * Sorted by date, then start time.
 */
export function generateSessions(
  rules: CalendarRules,
  entries: readonly CalendarEntry[],
  slots: readonly TimetableSlot[],
): PlannedSession[] {
  for (const s of slots) {
    const w = s.weight ?? 1;
    if (!Number.isInteger(w) || w < 1) throw new RangeError(`slot ${s.id}: weight must be a whole number ≥ 1`);
  }
  const sessions: PlannedSession[] = [];
  for (const day of semesterDays(rules, entries)) {
    if (day.timetableWeekday === null) continue;
    for (const slot of slots) {
      if (slot.weekday !== day.timetableWeekday || !slotApplies(slot, day.date)) continue;
      sessions.push({
        date: day.date,
        slotId: slot.id,
        subjectId: slot.subjectId,
        start: slot.start,
        end: slot.end,
        weight: slot.weight ?? 1,
      });
    }
  }
  return sessions.sort((a, b) => compareDates(a.date, b.date) || a.start.localeCompare(b.start));
}

/**
 * Attendance units still to come (R in the spec) from `from` (included),
 * for one subject or, without `subjectId`, overall.
 */
export function remainingUnits(sessions: readonly PlannedSession[], from: IsoDate, subjectId?: string): number {
  let units = 0;
  for (const s of sessions) {
    if (subjectId !== undefined && s.subjectId !== subjectId) continue;
    if (compareDates(s.date, from) >= 0) units += s.weight;
  }
  return units;
}

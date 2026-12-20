/**
 * Local holidays asked again each year (ADR 0030). The rule lives in core
 * (`localHolidayAsks`); this file gathers the student's records and saves the answers.
 */
import { classifyDay, localHolidayAsks, type IsoDate, type LocalHolidayAsk, type LocalHolidayRecord } from '@kyakaru/core/calendar';
import { allEntries, calendarRules } from './model';
import { newId, updateData, type AppData } from './store';

/** Every day the student ever marked as a local holiday, this semester and past ones. */
export function localRecords(data: AppData): LocalHolidayRecord[] {
  const past = data.history.flatMap((h) => h.snapshot?.entries ?? []);
  return [...past, ...data.entries].filter((e) => e.local).map((e) => ({ name: e.name, from: e.from, to: e.to }));
}

/** Local holidays coming round in the next week that fall on class days and aren't answered yet. */
export function localAsks(data: AppData, today: IsoDate): LocalHolidayAsk[] {
  const rules = calendarRules(data);
  if (!rules) return [];
  const entries = allEntries(data);
  return localHolidayAsks(localRecords(data), today, {
    answered: data.localAsked ?? {},
    alreadyOff: (d) => !classifyDay(d, rules, entries).isWorkingDay,
  });
}

/** Yes: the days go in the calendar as a local holiday (asked again next year). No: classes as usual. */
export function answerLocal(ask: LocalHolidayAsk, yes: boolean): void {
  updateData((d) => ({
    ...d,
    localAsked: { ...(d.localAsked ?? {}), [ask.key]: yes ? 'yes' : 'no' },
    entries: yes ? [...d.entries, { id: newId('cal'), kind: 'holiday', name: ask.name, from: ask.from, to: ask.to, source: 'manual', local: true }] : d.entries,
  }));
}

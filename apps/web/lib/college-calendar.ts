/**
 * Reading a college academic calendar without AI (ADR 0030): pasted text, or the rows of an
 * Excel / Word / CSV / PDF file. Each line with a date becomes a calendar entry; the words on
 * the line decide what kind (holiday, exams, vacation, extra working day). Lines that are
 * only events (registration, fee payment) are kept but switched off for the student to check.
 * Photos go to the AI reader instead and come back in the same `CalendarDraft` shape.
 */
import { WEEKDAY_NAMES, addDays, compareDates, toDayNumber, weekdayOf, type CalendarEntryKind, type IsoDate, type Weekday } from '@kyakaru/core/calendar';
import { findDate } from './exams';
import type { ExtractedCalendar } from './photo/schema';
import type { StoredEntry } from './store';

export interface DraftEntry {
  readonly from: IsoDate;
  readonly to: IsoDate;
  readonly kind: CalendarEntryKind;
  readonly name: string;
  readonly followsWeekday?: Weekday;
  /** Switched off when it looks like an event rather than a day off, or is already saved. */
  readonly include: boolean;
  /** Why it is switched off, for the Check-it screen. */
  readonly why?: 'event' | 'saved' | 'outside';
}

export interface CalendarDraft {
  readonly entries: readonly DraftEntry[];
  readonly semesterStart?: IsoDate;
  readonly lastTeachingDay?: IsoDate;
}

/** The semester a calendar is for: dates printed without a year are placed inside it. */
export interface SemesterWindow {
  readonly start: IsoDate;
  readonly end: IsoDate;
}

const MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec';
const MONTH_NUM: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

const EXAM = /\b(exams?|examinations?|tests?|sessionals?|internals?|viva|practicals?|mid[\s-]?sem|end[\s-]?sem|mid[\s-]?term|end[\s-]?term|ese|mse|cat[\s-]?[12i]+|assessment)\b/i;
const VACATION = /\b(vacation|vacations|break|recess|holidays\b.*\bto\b|winter|summer|autumn|pooja break|puja break)\b/i;
const WORKING = /\b(working day|working saturday|compensatory|instructional day|will follow|follows?|timetable of)\b/i;
const START = /\b(commencement|classes (begin|start|commence)|class work begins|reopen(ing|s)?|first day of (classes|instruction)|semester begins)\b/i;
const END = /\b(last (teaching|instructional|working|class) day|last day of (classes|instruction|teaching)|classes end|end of classes|class work ends)\b/i;
const HOLIDAY =
  /\b(no class|no classes|holiday|holidays|jayanti|jayan?thi|chutti|closed|festival|puja|pooja|diwali|deepavali|holi|eid|id[\s-]ul|bakrid|christmas|pongal|onam|navratri|dussehra|dasara|vijayadashami|durga|ganesh|chaturthi|chhath|bihu|guru nanak|gurpurab|good friday|easter|independence|republic|gandhi|muharram|raksha|rakhi|janmashtami|ram navami|mahavir|buddha|lohri|makar|sankranti|shivratri|vasant|basant|baisakhi|vaisakhi|ugadi|gudi padwa|milad|ambedkar|labour day|may day|bhai dooj|govardhan|karva|teej|kali puja|mahalaya)\b/i;
const WEEKDAY_WORDS: Record<string, Weekday> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

/** Place a month-day in the year that puts it nearest the semester. */
function placeInSemester(date: IsoDate, sem: SemesterWindow): IsoDate {
  const md = date.slice(5);
  const startYear = Number(sem.start.slice(0, 4));
  const mid = (toDayNumber(sem.start) + toDayNumber(sem.end)) / 2;
  let best = `${startYear}-${md}`;
  for (const y of [startYear - 1, startYear, startYear + 1]) {
    const d = `${y}-${md}`;
    if (Math.abs(toDayNumber(d) - mid) < Math.abs(toDayNumber(best) - mid)) best = d;
  }
  return best;
}

/** A date in `text` and whether the year was printed. 2000 and 2001 tell the two apart. */
function dateIn(text: string, sem: SemesterWindow): { date: IsoDate; match: string } | null {
  const a = findDate(text, 2000);
  if (!a) return null;
  const b = findDate(text, 2001);
  // Keep punctuation after the date ("14 Nov, no classes") in the name.
  const match = a.match.replace(/[\s,.-]+$/, '');
  if (b && b.date === a.date) return { date: a.date, match }; // the year was printed
  return { date: placeInSemester(a.date, sem), match };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** "20-24 Oct", "20th to 24th October 2026", "20 – 24 Oct": a range inside one month. */
function shortRange(text: string, sem: SemesterWindow): { from: IsoDate; to: IsoDate; match: string } | null {
  const m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|—|to|till|until|se)\\s*(\\d{1,2})(?:st|nd|rd|th)?[\\s.-]*(${MON})[a-z]*\\.?(?:[\\s,.-]*(\\d{4}))?`, 'i').exec(text);
  if (!m) return null;
  const month = MONTH_NUM[m[3]!.toLowerCase()]!;
  const d1 = Number(m[1]);
  const d2 = Number(m[2]);
  if (d1 < 1 || d2 < d1 || d2 > 31) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  let from = `${m[4] ?? '2000'}-${pad(month)}-${pad(d1)}`;
  if (!m[4]) from = placeInSemester(from, sem);
  return { from, to: addDays(from, d2 - d1), match: m[0] };
}

/** What a line means from its words, and the range length. */
export function kindOf(name: string, days: number): { kind: CalendarEntryKind; event: boolean } {
  if (WORKING.test(name) && !/\bno\b/i.test(name)) return { kind: 'working-day', event: false };
  if (EXAM.test(name)) return { kind: 'exam-period', event: false };
  if (VACATION.test(name)) return { kind: 'vacation', event: false };
  if (HOLIDAY.test(name)) return { kind: days >= 4 ? 'vacation' : 'holiday', event: false };
  return { kind: 'holiday', event: true };
}

function cleanName(text: string): string {
  return text
    // Words left between two dates once the dates are taken out ("fest 12 Nov to 14 Nov").
    .replace(/(^|\s)(?:from\s+)?(?:to|till|until|se|tak|and|–|—|-)(?=\s*(?:[,;:]|$))/gi, ' ')
    .replace(/\s+([,;:])/g, '$1')
    .replace(/\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|nesday|rsday|urday)?\b\.?/gi, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\b(from|to|till|until|on|and|se|tak)\b\s*$/gi, ' ')
    .replace(/^[\s\d.)\-:|•*–]+/, '')
    .replace(/^\s*(from|on)\b/i, '')
    .replace(/[\s|:,–—-]+$/g, '')
    .replace(/^[\s|:,–—-]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

type LineResult = { entry: DraftEntry } | { start: IsoDate } | { end: IsoDate } | null;

/** One line of a calendar ("20-24 Oct: Diwali break", "15/08/2026 Independence Day"), or null. */
export function lineToEntry(line: string, sem: SemesterWindow): LineResult {
  const text = line.replace(/\s+/g, ' ').trim();
  if (!text) return null;
  let from: IsoDate;
  let to: IsoDate;
  let rest: string;
  const range = shortRange(text, sem);
  if (range) {
    ({ from, to } = range);
    rest = text.replace(range.match, ' ');
  } else {
    const first = dateIn(text, sem);
    if (!first) return null;
    from = first.date;
    to = first.date;
    rest = text.replace(new RegExp(escape(first.match), 'i'), ' ');
    const second = dateIn(rest, sem);
    if (second) {
      const gap = toDayNumber(second.date) - toDayNumber(from);
      if (gap >= 0 && gap <= 120) {
        to = second.date;
        rest = rest.replace(new RegExp(escape(second.match), 'i'), ' ');
      }
    }
  }
  const name = cleanName(rest);
  if (START.test(name)) return { start: from };
  if (END.test(name)) return { end: to };
  const days = toDayNumber(to) - toDayNumber(from) + 1;
  const { kind, event } = kindOf(name, days);
  const follows = kind === 'working-day' ? /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?:'s)?\s+(?:time\s*table|timetable|schedule)/i.exec(rest) : null;
  const followsWeekday = follows ? WEEKDAY_WORDS[follows[1]!.toLowerCase()]! : undefined;
  return {
    entry: {
      from,
      to,
      kind,
      name:
        kind === 'working-day'
          ? `Working ${WEEKDAY_NAMES[weekdayOf(from)]}${followsWeekday !== undefined ? ` (${WEEKDAY_NAMES[followsWeekday]} timetable)` : ''}`
          : name || (kind === 'exam-period' ? 'Exams' : kind === 'vacation' ? 'Vacation' : 'Holiday'),
      ...(followsWeekday !== undefined ? { followsWeekday } : {}),
      include: !event,
      ...(event ? { why: 'event' as const } : {}),
    },
  };
}

function collect(results: readonly LineResult[]): CalendarDraft {
  let semesterStart: IsoDate | undefined;
  let lastTeachingDay: IsoDate | undefined;
  const entries: DraftEntry[] = [];
  for (const r of results) {
    if (!r) continue;
    if ('start' in r) semesterStart ??= r.start;
    else if ('end' in r) lastTeachingDay = r.end;
    else entries.push(r.entry);
  }
  return {
    entries: entries.sort((a, b) => compareDates(a.from, b.from)),
    ...(semesterStart ? { semesterStart } : {}),
    ...(lastTeachingDay ? { lastTeachingDay } : {}),
  };
}

/** Pasted text: one entry per line. */
export function calendarFromText(text: string, sem: SemesterWindow): CalendarDraft {
  return collect(text.split(/\r?\n/).map((l) => lineToEntry(l, sem)));
}

/** A table (Excel, Word, CSV) or PDF lines: each row is read as one line. */
export function calendarFromRows(rows: readonly (readonly string[])[], sem: SemesterWindow): CalendarDraft {
  return collect(rows.map((row) => lineToEntry(row.map((c) => c.trim()).filter(Boolean).join(' – '), sem)));
}

const DAY_INDEX: Record<string, Weekday> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** What the AI reader returned, in the same shape. Missing years are placed in the semester. */
export function calendarFromAi(ai: ExtractedCalendar, sem: SemesterWindow): CalendarDraft {
  const fix = (d: string): IsoDate | null => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
    return d.startsWith('0000') ? placeInSemester(`2000${d.slice(4)}`, sem) : d;
  };
  const entries: DraftEntry[] = [];
  for (const e of ai.entries) {
    const from = fix(e.from);
    if (!from) continue;
    let to = fix(e.to) ?? from;
    if (compareDates(to, from) < 0) to = from;
    entries.push({
      from,
      to,
      kind: e.kind,
      name: e.name.trim() || 'Holiday',
      ...(e.kind === 'working-day' && e.follows ? { followsWeekday: DAY_INDEX[e.follows]! } : {}),
      include: true,
    });
  }
  const semesterStart = fix(ai.semesterStart);
  const lastTeachingDay = fix(ai.lastTeachingDay);
  return {
    entries: entries.sort((a, b) => compareDates(a.from, b.from)),
    ...(semesterStart ? { semesterStart } : {}),
    ...(lastTeachingDay ? { lastTeachingDay } : {}),
  };
}

/**
 * Switch off entries the student already has (same kind and dates), and, given the semester,
 * entries entirely outside it (exams and breaks after the last class day still count).
 */
export function markSaved(draft: CalendarDraft, saved: readonly StoredEntry[], sem?: SemesterWindow): CalendarDraft {
  const have = new Set(saved.map((e) => `${e.kind}|${e.from}|${e.to}`));
  const start = draft.semesterStart ?? sem?.start;
  const end = draft.lastTeachingDay ?? sem?.end;
  return {
    ...draft,
    entries: draft.entries.map((e) => {
      if (have.has(`${e.kind}|${e.from}|${e.to}`)) return { ...e, include: false, why: 'saved' as const };
      if (start && end && (compareDates(e.to, start) < 0 || compareDates(e.from, addDays(end, 60)) > 0)) return { ...e, include: false, why: 'outside' as const };
      return e;
    }),
  };
}

/** "Sat follows Mon" for the Check-it list. */
export function followsLabel(w: Weekday | undefined): string {
  return w === undefined ? '' : `runs ${WEEKDAY_NAMES[w]}'s timetable`;
}

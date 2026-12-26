/**
 * Exam & trip-home predictor, web side (spec §4.9, ADR 0029): gathers every exam schedule
 * the app knows about, and reads exam dates out of pasted text and table files for free.
 * The prediction maths lives in core (`predictExams`).
 */
import {
  addDays,
  compareDates,
  predictExams,
  type ExamKind,
  type ExamPaper,
  type ExamPrediction,
  type ExamSchedule,
  type IsoDate,
} from '@kyakaru/core/calendar';
import type { AppData, ExamType, StoredEntry } from './store';

/** Lab exams and "other" exams are shown and count as days off, but don't feed Bunty's mid/end guess. */
const isTheory = (e: { examKind?: ExamType }) => !e.examKind || e.examKind === 'mid' || e.examKind === 'end';

/** One exam the student set (ADR 0050): what kind, its dates, rough or confirmed. */
export interface ExamItem {
  readonly id: string;
  readonly kind: ExamType;
  readonly name: string;
  readonly from: IsoDate;
  readonly to: IsoDate;
  readonly roughStart?: StoredEntry['roughStart'];
  readonly papers?: readonly ExamPaper[];
  readonly paperCount?: number;
  readonly entry: StoredEntry;
}

/** Every exam this semester, in date order. */
export function examList(data: AppData): ExamItem[] {
  const end = data.semester?.lastTeachingDay;
  return data.entries
    .filter((e) => e.kind === 'exam-period')
    .map((e) => ({
      id: e.id,
      kind: e.examKind ?? (end ? kindOfRange(e.from, end) : 'end'),
      name: e.name,
      from: e.from,
      to: e.to,
      ...(e.roughStart ? { roughStart: e.roughStart } : {}),
      ...(e.papers ? { papers: e.papers } : {}),
      ...(e.paperCount ? { paperCount: e.paperCount } : {}),
      entry: e,
    }))
    .sort((a, b) => compareDates(a.from, b.from));
}

export const EXAM_TYPE: Record<ExamType, { label: string; emoji: string }> = {
  mid: { label: 'Mid-sem', emoji: '📝' },
  end: { label: 'End-sem', emoji: '🎓' },
  lab: { label: 'Lab exams', emoji: '🧪' },
  other: { label: 'Exam', emoji: '✏️' },
};

/** "Mid-sem 1", "Mid-sem 2", "End-sem", "Lab exams", or the name the student gave. */
export function examLabel(e: ExamItem, list: readonly ExamItem[]): string {
  const generic = !e.name || /^(mid|end)-sem exams?( \d)?$|^lab exams$|^exams?$/i.test(e.name.trim());
  if (!generic) return e.name;
  if (e.kind === 'mid') {
    const mids = list.filter((x) => x.kind === 'mid');
    return mids.length > 1 ? `Mid-sem ${mids.indexOf(e) + 1}` : 'Mid-sem';
  }
  return EXAM_TYPE[e.kind].label;
}

/** An exam range in a calendar: an end-sem if it starts around the last class day, else a mid-sem. */
export function kindOfRange(from: IsoDate, lastTeachingDay: IsoDate): ExamKind {
  return compareDates(from, addDays(lastTeachingDay, -5)) >= 0 ? 'end' : 'mid';
}

/** Mid-sem or end-sem for an exam entry: what the student picked, else guessed from its dates. */
export function examKindOf(e: { from: IsoDate; examKind?: ExamType }, lastTeachingDay: IsoDate): ExamKind {
  return e.examKind === 'mid' || e.examKind === 'end' ? e.examKind : kindOfRange(e.from, lastTeachingDay);
}

/**
 * Every schedule the predictor can use: the ones the student saved, plus exam ranges
 * from past semesters kept in the app (their own records) and from this semester's
 * calendar (treated as official dates).
 */
export function examSchedules(data: AppData): ExamSchedule[] {
  // Dates & target is the one place for this semester's exams (ADR 0049): an exam entered there
  // replaces an older "this sem" schedule of the same kind saved elsewhere.
  const semEnd = data.semester?.lastTeachingDay;
  const entered = new Set(semEnd ? data.entries.filter((e) => e.kind === 'exam-period' && !e.roughStart && isTheory(e)).map((e) => examKindOf(e, semEnd)) : []);
  const saved = (data.exams ?? []).filter((s) => !(s.source === 'official' && entered.has(s.kind)));
  const out: ExamSchedule[] = [...saved];
  const has = (pred: (s: ExamSchedule) => boolean) => out.some(pred);

  for (const past of data.history) {
    const snap = past.snapshot;
    if (!snap) continue;
    snap.entries
      .filter((e) => e.kind === 'exam-period' && isTheory(e))
      .forEach((e, i) => {
        const kind = kindOfRange(e.from, snap.semester.lastTeachingDay);
        const anchor = kind === 'end' ? snap.semester.lastTeachingDay : snap.semester.start;
        if (has((s) => s.source === 'own' && s.kind === kind && s.anchor === anchor)) return;
        out.push({ id: `hist-${past.id}-${i}`, label: `${past.name}: ${e.name}`, source: 'own', kind, anchor, papers: rangePapers(e.from, e.to), rangeOnly: true });
      });
  }

  const sem = data.semester;
  if (sem) {
    data.entries
      .filter((e) => e.kind === 'exam-period' && isTheory(e))
      .forEach((e, i) => {
        const kind = examKindOf(e, sem.lastTeachingDay);
        // A rough guess ("3rd week of Feb") is one more clue next to seniors' and past schedules,
        // not fixed dates (ADR 0048). Exact dates are treated as official.
        if (e.roughStart) {
          const anchor = kind === 'end' ? sem.lastTeachingDay : sem.start;
          out.push({ id: `rough-${i}`, label: `${e.name} (your rough guess)`, source: 'own', kind, anchor, papers: rangePapers(e.from, e.to), rangeOnly: true, ...(e.paperCount ? { paperCount: e.paperCount } : {}) });
          return;
        }
        if (has((s) => s.source === 'official' && s.kind === kind)) return;
        // A full date sheet keeps every paper (gaps, order); a start–end range only its two days.
        if (e.papers && e.papers.length > 0) {
          out.push({ id: `cal-${i}`, label: `${e.name} (your date sheet)`, source: 'official', kind, papers: [...e.papers].sort((a, b) => compareDates(a.date, b.date)) });
          return;
        }
        out.push({ id: `cal-${i}`, label: `${e.name} (your calendar)`, source: 'official', kind, papers: rangePapers(e.from, e.to), rangeOnly: true, ...(e.paperCount ? { paperCount: e.paperCount } : {}) });
      });
  }
  return out;
}

function rangePapers(from: IsoDate, to: IsoDate): ExamPaper[] {
  return from === to ? [{ date: from, subject: 'Exams' }] : [{ date: from, subject: 'First paper' }, { date: to, subject: 'Last paper' }];
}

/** The prediction for one kind of exam this semester, or null without a semester or schedules. */
export function examPrediction(data: AppData, kind: ExamKind): ExamPrediction | null {
  if (!data.semester) return null;
  return predictExams(examSchedules(data), { start: data.semester.start, lastTeachingDay: data.semester.lastTeachingDay }, kind);
}

/** Which exams matter next: mid-sems until they're over, then end-sems. */
export function nextExamKind(data: AppData, today: IsoDate): ExamKind {
  const mid = examPrediction(data, 'mid');
  return mid && compareDates(mid.end.to, today) >= 0 ? 'mid' : 'end';
}

// ---------------------------------------------------------------------------------------
// Reading dates out of text and tables (free, on the phone, no AI).

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};
const MON = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
const pad = (n: number) => String(n).padStart(2, '0');

function make(y: number, m: number, d: number): IsoDate | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 ? `${y}-${pad(m)}-${pad(d)}` : null;
}
const fullYear = (y: string | undefined, fallback: number) => (!y ? fallback : y.length === 2 ? 2000 + Number(y) : Number(y));

/** A date somewhere in `text` (Indian day-first order), and where it was. `year` fills a missing year. */
export function findDate(text: string, year: number): { date: IsoDate; match: string } | null {
  const t = text.toLowerCase();
  let m = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(t);
  if (m) {
    const d = make(Number(m[1]), Number(m[2]), Number(m[3]));
    if (d) return { date: d, match: m[0] };
  }
  m = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?\b/.exec(t);
  if (m) {
    const d = make(fullYear(m[3], year), Number(m[2]), Number(m[1]));
    if (d) return { date: d, match: m[0] };
  }
  m = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s.-]*(${MON})\\b[\\s,.-]*(\\d{4}|\\d{2}(?!\\s*(?::|am|pm)))?`).exec(t);
  if (m) {
    const d = make(fullYear(m[3], year), MONTHS[m[2]!]!, Number(m[1]));
    if (d) return { date: d, match: m[0] };
  }
  m = new RegExp(`\\b(${MON})[\\s.-]*(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s*(\\d{4}))?`).exec(t);
  if (m) {
    const d = make(fullYear(m[3], year), MONTHS[m[1]!]!, Number(m[2]));
    if (d) return { date: d, match: m[0] };
  }
  return null;
}

const TIME = /\b\d{1,2}[:.]\d{2}\s*(?:am|pm)?(?:\s*(?:-|–|to)\s*\d{1,2}[:.]\d{2}\s*(?:am|pm)?)?|\b\d{1,2}\s*(?:am|pm)(?:\s*(?:-|–|to)\s*\d{1,2}\s*(?:am|pm))?/i;
const DAY_NAME = /\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|nesday|rsday|urday)?\b\.?/gi;

/** Subject text left in a line once the date, time, weekday and serial number are taken out. */
function subjectFrom(text: string): string {
  return text
    .replace(DAY_NAME, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/^[\s\d.)\-:|•*]+/, '')
    .replace(/[\s|:,–-]+$/g, '')
    .replace(/^[\s|:,–-]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** One paper from a line of text ("12/05 Mon OS 10-1" or "Operating Systems – 12th May"), or null. */
export function paperFromText(line: string, year: number): ExamPaper | null {
  const found = findDate(line, year);
  if (!found) return null;
  let rest = line.replace(new RegExp(found.match.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' ');
  const time = TIME.exec(rest)?.[0];
  if (time) rest = rest.replace(time, ' ');
  const subject = subjectFrom(rest);
  return { date: found.date, subject: subject || 'Paper', ...(time ? { time: time.trim() } : {}) };
}

/** Papers from pasted text, e.g. a WhatsApp message with one paper per line. */
export function papersFromText(text: string, year: number): ExamPaper[] {
  return sortPapers(text.split(/\r?\n/).flatMap((l) => paperFromText(l, year) ?? []));
}

/** Papers from a table (Excel, CSV, Word, PDF): each row with a date is a paper. */
export function papersFromRows(rows: readonly (readonly string[])[], year: number): ExamPaper[] {
  const grid = papersFromGrid(rows, year);
  if (grid.length) return grid;
  return sortPapers(
    rows.flatMap((row) => {
      const cells = row.map((c) => c.trim()).filter(Boolean);
      const dateCell = cells.find((c) => findDate(c, year));
      if (!dateCell) return [];
      const date = findDate(dateCell, year)!.date;
      const time = cells.map((c) => TIME.exec(c)?.[0]).find(Boolean);
      // The subject is the longest cell that isn't the date, the time, a weekday or a number.
      const subject = cells
        .filter((c) => c !== dateCell && !(time && c.includes(time)) && !/^\d+\.?$/.test(c))
        .map(subjectFrom)
        .filter(Boolean)
        .sort((a, b) => b.length - a.length)[0];
      return [{ date, subject: subject || subjectFrom(dateCell.replace(findDate(dateCell, year)!.match, '')) || 'Paper', ...(time ? { time: time.trim() } : {}) }];
    }),
  );
}

/** A date sheet with times across the top: every filled box is a paper, several a day. */
function papersFromGrid(rows: readonly (readonly string[])[], year: number): ExamPaper[] {
  const out: ExamPaper[] = [];
  let times: readonly string[] = [];
  for (const row of rows) {
    const clocks = row.filter((c) => /\d\s*(am|pm|noon)|\d[:.]\d\d\s*[-–—]/i.test(c) && c.length < 32 && !findDate(c, year)).length;
    if (clocks >= 2) times = row;
    const at = row.findIndex((c) => findDate(c, year));
    if (at < 0 || times.length !== row.length) continue;
    const date = findDate(row[at]!, year)!.date;
    row.forEach((cell, c) => {
      const subject = subjectFrom(cell.trim());
      // The same paper twice is a box read twice, not two exams.
      if (c !== at && /[A-Za-z]{3}/.test(subject) && !out.some((p) => p.subject === subject)) out.push({ date, subject, ...(times[c]?.trim() ? { time: times[c]!.trim() } : {}) });
    });
  }
  return sortPapers(out);
}

function sortPapers(papers: ExamPaper[]): ExamPaper[] {
  return papers.sort((a, b) => compareDates(a.date, b.date));
}

/** A year for dates printed without one: the year the anchor falls in. */
export function yearHint(anchor: IsoDate | undefined, today: IsoDate): number {
  return Number((anchor ?? today).slice(0, 4));
}

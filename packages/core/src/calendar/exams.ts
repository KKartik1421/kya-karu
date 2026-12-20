/**
 * Exam & trip-home predictor (spec §4.9, ADR 0006, ADR 0029).
 *
 * Past exam schedules (seniors', or the student's own past semesters) are lined up
 * against their own last class day. The pattern (how long after the last class the
 * first paper comes, how long exams run, gaps between papers, how long the vacation
 * is) is applied to this semester. Rules and simple statistics, no black box: every
 * prediction is a date window with a confidence level. An official schedule wins.
 */
import { addDays, compareDates, toDayNumber, type IsoDate } from './dates';

export interface ExamPaper {
  readonly date: IsoDate;
  readonly subject: string;
  /** "10:00" or "10:00-13:00", as printed; optional. */
  readonly time?: string;
}

/** senior = a senior's / past year's schedule, own = the student's own past semester, official = this semester's. */
export type ExamSource = 'senior' | 'own' | 'official';

/** Mid-sems are lined up against when classes started; end-sems against the last class day. */
export type ExamKind = 'mid' | 'end';

export interface ExamSchedule {
  readonly id: string;
  readonly label: string;
  readonly source: ExamSource;
  readonly kind: ExamKind;
  readonly papers: readonly ExamPaper[];
  /**
   * The day that semester's exams are lined up against: when classes started (mid-sem)
   * or the last class day (end-sem). Needed for past schedules; ignored for official ones.
   */
  readonly anchor?: IsoDate;
  /** When classes started again after the vacation, for the trip back. */
  readonly nextStart?: IsoDate;
  /**
   * Only the first and last exam day are known (typed in quickly, or an "exams" range in the
   * calendar): `papers` holds just those two days, and gaps come from `gap` if given.
   */
  readonly rangeOnly?: boolean;
  /** Number of papers, when typed in quickly. */
  readonly paperCount?: number;
  /** Usual days OFF between two papers, when typed in quickly ("2 din ka gap" = 2; back to back = 0). */
  readonly gap?: number;
}

/** This semester's dates the prediction is lined up against. */
export interface SemesterAnchors {
  readonly start: IsoDate;
  readonly lastTeachingDay: IsoDate;
}

export interface DateWindow {
  readonly from: IsoDate;
  readonly to: IsoDate;
}

export type Confidence = 'low' | 'medium' | 'high' | 'official';

export interface GapPattern {
  readonly min: number;
  readonly max: number;
  /** Median days between consecutive papers. */
  readonly typical: number;
}

export interface ExamPrediction {
  readonly confidence: Confidence;
  /** How many past schedules the prediction is built on (0 for an official schedule alone). */
  readonly basis: number;
  readonly start: DateWindow;
  readonly end: DateWindow;
  /** Days between papers, from schedules that list every paper. */
  readonly gap: GapPattern | null;
  /** End-sem: days with no classes and no papers before the first paper (prep leave). 0 for mid-sems. */
  readonly prep: { readonly min: number; readonly max: number };
  /** Likely number of papers, if known. */
  readonly papers: number | null;
  /** The day after the last paper: the earliest day to travel home. */
  readonly leaveOn: DateWindow;
  /** The day before classes start again, if past vacations are known. */
  readonly backBy: DateWindow | null;
  /** Papers in the order of the most recent past schedule, shifted to the likely start. */
  readonly guess: readonly ExamPaper[];
  /** With an official schedule: how many days the prediction from past schedules was off (0 = inside the window). */
  readonly offBy?: number;
}

const days = (a: IsoDate, b: IsoDate) => toDayNumber(b) - toDayNumber(a);

/** Distinct paper dates, in order. */
export function paperDates(papers: readonly ExamPaper[]): IsoDate[] {
  return [...new Set(papers.map((p) => p.date))].sort(compareDates);
}

/** Days between consecutive exam days. */
export function paperGaps(papers: readonly ExamPaper[]): number[] {
  const d = paperDates(papers);
  return d.slice(1).map((x, i) => days(d[i]!, x));
}

function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
}

interface Pattern {
  readonly schedule: ExamSchedule;
  readonly first: IsoDate;
  /** First paper minus the last class day. */
  readonly offset: number;
  /** Last paper minus the first. */
  readonly duration: number;
  /** Next semester's start minus the last paper. */
  readonly vacation?: number;
}

function patternOf(s: ExamSchedule): Pattern | null {
  const d = paperDates(s.papers);
  if (!s.anchor || d.length === 0) return null;
  const offset = days(s.anchor, d[0]!);
  // Exams far from their anchor mean the schedule was matched to the wrong semester.
  if (s.kind === 'end' ? offset < -3 || offset > 60 : offset < 7 || offset > 150) return null;
  const last = d[d.length - 1]!;
  const vacation = s.nextStart ? days(last, s.nextStart) : undefined;
  return { schedule: s, first: d[0]!, offset, duration: days(d[0]!, last), ...(vacation !== undefined && vacation > 0 && vacation < 120 ? { vacation } : {}) };
}

/** How far `date` is outside `window` (0 when inside). */
export function daysOutside(date: IsoDate, window: DateWindow): number {
  if (compareDates(date, window.from) < 0) return days(date, window.from);
  if (compareDates(date, window.to) > 0) return days(window.to, date);
  return 0;
}

/** Day differences between papers (back to back = 1). A typed `gap` counts days off, so it is one less. */
function gapsOfSchedule(s: ExamSchedule): number[] {
  if (!s.rangeOnly) return paperGaps(s.papers);
  return s.gap !== undefined && s.gap >= 0 ? [s.gap + 1] : [];
}

function paperCountOf(s: ExamSchedule): number | null {
  if (s.paperCount) return s.paperCount;
  return s.rangeOnly ? null : paperDates(s.papers).length;
}

function fromPast(past: readonly Pattern[], anchor: IsoDate, kind: ExamKind): Omit<ExamPrediction, 'offBy'> | null {
  if (past.length === 0) return null;
  const n = past.length;
  // Fewer schedules: a wider window, so the student isn't promised a precision we don't have.
  const widen = n === 1 ? 3 : n === 2 ? 1 : 0;
  const offsets = past.map((p) => p.offset);
  const durations = past.map((p) => p.duration);
  const startFrom = addDays(anchor, Math.max(1, Math.min(...offsets) - widen));
  const startTo = addDays(anchor, Math.max(1, Math.max(...offsets) + widen));
  const start = { from: startFrom, to: startTo };
  const end = { from: addDays(startFrom, Math.min(...durations)), to: addDays(startTo, Math.max(...durations) + (widen ? 1 : 0)) };

  const spread = Math.max(...offsets) - Math.min(...offsets) + Math.max(...durations) - Math.min(...durations);
  const confidence: Confidence = n >= 3 && spread <= 6 ? 'high' : n >= 2 && spread <= 10 ? 'medium' : 'low';

  const gaps = past.flatMap((p) => gapsOfSchedule(p.schedule));
  const counts = past.flatMap((p) => paperCountOf(p.schedule) ?? []);
  const gap = gaps.length ? { min: Math.min(...gaps), max: Math.max(...gaps), typical: median(gaps) } : null;

  const vacations = past.flatMap((p) => (p.vacation !== undefined ? [p.vacation] : []));
  const backBy = vacations.length ? { from: addDays(end.from, Math.min(...vacations) - 1), to: addDays(end.to, Math.max(...vacations) - 1) } : null;

  // The newest schedule that lists its papers gives the likely order.
  const newest = [...past].filter((p) => !p.schedule.rangeOnly).sort((a, b) => compareDates(b.first, a.first))[0];
  const guess = newest
    ? [...newest.schedule.papers].sort((a, b) => compareDates(a.date, b.date)).map((p) => ({ ...p, date: addDays(startFrom, days(newest.first, p.date)) }))
    : [];

  return {
    confidence,
    basis: n,
    start,
    end,
    gap,
    prep: kind === 'end' ? { min: Math.max(0, days(anchor, start.from) - 1), max: Math.max(0, days(anchor, start.to) - 1) } : { min: 0, max: 0 },
    papers: counts.length ? median(counts) : null,
    leaveOn: { from: addDays(end.from, 1), to: addDays(end.to, 1) },
    backBy,
    guess,
  };
}

/**
 * Predicts this semester's mid-sem or end-sem exams from past schedules of the same kind.
 * An `official` schedule (or an exam range the student put in this semester's calendar)
 * replaces the prediction; the past schedules then only tell how far off they would have been.
 */
export function predictExams(schedules: readonly ExamSchedule[], semester: SemesterAnchors, kind: ExamKind = 'end'): ExamPrediction | null {
  const anchor = kind === 'end' ? semester.lastTeachingDay : semester.start;
  const same = schedules.filter((s) => s.kind === kind);
  const past = same.filter((s) => s.source !== 'official').flatMap((s) => patternOf(s) ?? []);
  const predicted = fromPast(past, anchor, kind);
  const official = same.find((s) => s.source === 'official' && s.papers.length > 0);
  if (!official) return predicted;

  const d = paperDates(official.papers);
  const first = d[0]!;
  const last = d[d.length - 1]!;
  const gaps = gapsOfSchedule(official);
  return {
    confidence: 'official',
    basis: predicted?.basis ?? 0,
    start: { from: first, to: first },
    end: { from: last, to: last },
    gap: gaps.length ? { min: Math.min(...gaps), max: Math.max(...gaps), typical: median(gaps) } : predicted?.gap ?? null,
    prep: kind === 'end' ? { min: Math.max(0, days(anchor, first) - 1), max: Math.max(0, days(anchor, first) - 1) } : { min: 0, max: 0 },
    papers: paperCountOf(official) ?? predicted?.papers ?? null,
    leaveOn: { from: addDays(last, 1), to: addDays(last, 1) },
    backBy: predicted?.backBy ? { from: addDays(last, days(predicted.end.from, predicted.backBy.from)), to: addDays(last, days(predicted.end.to, predicted.backBy.to)) } : null,
    guess: official.rangeOnly ? [] : [...official.papers].sort((a, b) => compareDates(a.date, b.date)),
    ...(predicted ? { offBy: Math.max(daysOutside(first, predicted.start), daysOutside(last, predicted.end)) } : {}),
  };
}

// ---------------------------------------------------------------------------------------
// Ticket booking. Rules change, so they live here as settings, with the day they were checked.

export type TravelMode = 'train' | 'bus';

export interface BookingRule {
  readonly mode: TravelMode;
  /** Tickets open this many days before the journey (journey date not counted). */
  readonly daysAhead: number;
  /** Time booking opens on that day, if fixed. */
  readonly opensAt?: string;
  /** Last-minute quota (Indian Railways Tatkal): opens `daysBefore` the journey. */
  readonly tatkal?: { readonly daysBefore: number; readonly ac: string; readonly nonAc: string };
  /** When these numbers were last checked against the operator's rules. */
  readonly checked: IsoDate;
}

/**
 * Indian Railways: 60-day advance reservation period from 1 Nov 2024 (was 120), general
 * booking from 8 AM; Tatkal the day before the journey, 10 AM AC / 11 AM non-AC.
 * Buses vary by operator; about a month is common.
 */
export const BOOKING_RULES: Readonly<Record<TravelMode, BookingRule>> = {
  train: { mode: 'train', daysAhead: 60, opensAt: '08:00', tatkal: { daysBefore: 1, ac: '10:00', nonAc: '11:00' }, checked: '2026-12-19' },
  bus: { mode: 'bus', daysAhead: 30, checked: '2026-12-19' },
};

export interface BookingPlan {
  /** The day to book for. */
  readonly travel: IsoDate;
  readonly opensOn: IsoDate;
  /** Days from today until booking opens (negative once open). */
  readonly daysUntil: number;
  readonly status: 'not-yet' | 'open' | 'gone';
  readonly tatkalOn?: IsoDate;
}

export function bookingPlan(travel: IsoDate, rule: BookingRule, today: IsoDate): BookingPlan {
  const opensOn = addDays(travel, -rule.daysAhead);
  const daysUntil = days(today, opensOn);
  const status = compareDates(today, travel) >= 0 ? 'gone' : daysUntil > 0 ? 'not-yet' : 'open';
  return { travel, opensOn, daysUntil, status, ...(rule.tatkal ? { tatkalOn: addDays(travel, -rule.tatkal.daysBefore) } : {}) };
}

/**
 * Which day to book the trip home for. Uncertain: the day after the LATEST likely last paper,
 * so the ticket never clashes with an exam (with a cancellable ticket until official dates are out).
 */
export function travelDay(prediction: ExamPrediction): IsoDate {
  return prediction.leaveOn.to;
}

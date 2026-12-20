/**
 * Bunty's plan for the coming days (ADR 0042): `recommendDay` for each day in order,
 * where a class Bunty says to skip on Monday counts against the same subject on Tuesday.
 * Shows how many classes the student can bunk safely and which ones they shouldn't.
 */
import { afterAttending, afterSkipping, suggest, summarise } from './maths';
import { planDay, recommendDay, type Choice, type ClassRecommendation, type DayClass, type DayRecommendation, type SubjectInputs } from './dayplan';
import type { AttendanceInput } from './types';

export interface DayToPlan {
  readonly date: string;
  /** That day's classes not marked yet, in time order. */
  readonly classes: readonly DayClass[];
}

export interface PlannedDay {
  readonly date: string;
  /** Each subject's numbers before this day, with earlier days' recommendations applied. */
  readonly before: SubjectInputs;
  readonly recommendation: DayRecommendation;
}

export interface DaysPlan {
  readonly days: readonly PlannedDay[];
  /** Each subject after following every recommendation. */
  readonly after: SubjectInputs;
  /** Units Bunty says can be skipped across these days. */
  readonly skipUnits: number;
  /** Units to attend. */
  readonly goUnits: number;
  /** Units that are a must-go (below target, no bunks left, or a test). */
  readonly mustUnits: number;
}

/**
 * `spread` (default on): instead of bunking every skippable class from the start and then
 * having none left, the safe bunks are spread evenly over the classes ahead. A subject's
 * k-th class can be skipped only once floor(bunks × k / classes left) allows it (ADR 0043).
 */
export function recommendDays(subjects: SubjectInputs, days: readonly DayToPlan[], options: { readonly reserve?: number; readonly spread?: boolean } = {}): DaysPlan {
  if (options.spread === false) return chained(subjects, days, options);
  const reserve = options.reserve ?? 2;
  let state: Record<string, AttendanceInput> = { ...subjects };
  const budget: Record<string, { bunks: number; total: number; seen: number; skipped: number }> = {};
  for (const [id, input] of Object.entries(subjects)) {
    budget[id] = { bunks: Math.max(0, summarise(input).safeSkips - reserve), total: input.remaining, seen: 0, skipped: 0 };
  }
  const planned: PlannedDay[] = [];
  let skipUnits = 0;
  let goUnits = 0;
  let mustUnits = 0;
  for (const day of days) {
    const classes = day.classes.filter((c) => {
      const s = state[c.subjectId];
      return s !== undefined && s.remaining >= (c.weight ?? 1);
    });
    if (classes.length === 0) continue;
    const before = state;
    const next = { ...before };
    const recs: ClassRecommendation[] = [];
    for (const c of classes) {
      const w = c.weight ?? 1;
      const cur = next[c.subjectId]!;
      const b = budget[c.subjectId]!;
      b.seen += w;
      const s = suggest(cur, { weight: w, reserve, ...(c.important ? { important: true } : {}) });
      const allowed = b.total > 0 ? Math.floor((b.bunks * b.seen) / b.total) : 0;
      const recommend: Choice = s.verdict === 'can-skip' && b.skipped + w <= allowed ? 'skip' : 'attend';
      if (recommend === 'skip') b.skipped += w;
      next[c.subjectId] = recommend === 'skip' ? afterSkipping(cur, w) : afterAttending(cur, w);
      recs.push({ ...s, classId: c.id, subjectId: c.subjectId, recommend });
      if (recommend === 'skip') skipUnits += w;
      else goUnits += w;
      if (s.verdict === 'must-go') mustUnits += w;
    }
    const choices = Object.fromEntries(recs.map((r) => [r.classId, r.recommend]));
    state = next;
    planned.push({
      date: day.date,
      before,
      recommendation: { classes: recs, wholeDayOff: recs.every((r) => r.recommend === 'skip'), plan: planDay(before, classes, choices) },
    });
  }
  return { days: planned, after: state, skipUnits, goUnits, mustUnits };
}

/** The plain chain: every skippable class is skipped as soon as it comes. */
function chained(subjects: SubjectInputs, days: readonly DayToPlan[], options: { readonly reserve?: number }): DaysPlan {
  let state: Record<string, AttendanceInput> = { ...subjects };
  const planned: PlannedDay[] = [];
  let skipUnits = 0;
  let goUnits = 0;
  let mustUnits = 0;
  for (const day of days) {
    // Classes of a subject with nothing left to plan (already counted elsewhere) are left out.
    const classes = day.classes.filter((c) => {
      const s = state[c.subjectId];
      return s !== undefined && s.remaining >= (c.weight ?? 1);
    });
    if (classes.length === 0) continue;
    const before = state;
    const recommendation = recommendDay(before, classes, options);
    const next = { ...before };
    for (const r of recommendation.classes) {
      const w = classes.find((c) => c.id === r.classId)?.weight ?? 1;
      next[r.subjectId] = r.recommend === 'skip' ? afterSkipping(next[r.subjectId]!, w) : afterAttending(next[r.subjectId]!, w);
      if (r.recommend === 'skip') skipUnits += w;
      else goUnits += w;
      if (r.verdict === 'must-go') mustUnits += w;
    }
    state = next;
    planned.push({ date: day.date, before, recommendation });
  }
  return { days: planned, after: state, skipUnits, goUnits, mustUnits };
}

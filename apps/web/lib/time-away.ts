/**
 * Days that need marks nobody taps (ADR 0061):
 * - Attendance given: a seminar, workshop, cultural program, anything the HOD gives attendance for, so those days' classes count as attended.
 * - Chill mode: the student isn't attending and doesn't want numbers; Bunty goes quiet.
 * - Starting late: every past class left unmarked was bunked; from here Bunty plans the comeback.
 *
 * Each day's marks are written when that day comes (`settle`, run on open and at midnight), so today's %
 * never includes days that haven't happened, and every screen, graph and feed just reads marks.
 * Pure: same data in, same data out.
 */
import { comeback, sessionKey, type ClassAhead, type Comeback, type Marks } from '@kyakaru/core/attendance';
import type { IsoDate, PlannedSession } from '@kyakaru/core/calendar';
import { buildModel, countsInOverall, overallSubjectInputs, overallTarget, pastUnmarked, subjectTarget, type AttendanceModel } from './model';
import type { AppData, DutyDays } from './store';

type Mark = Marks[string];

/** Writes the marks that are due by `today`. Returns the same object when there's nothing to do. */
export function settle(data: AppData, today: IsoDate): AppData {
  const until = data.chill?.until;
  const started = until && until <= today ? startAttending(data, today, until) : data;
  const due = (started.duties ?? []).filter((d) => d.from <= today);
  if (due.length === 0) return started;
  const sessions = buildModel(started, today).sessions.filter((s) => s.date <= today);
  const marks: Record<string, Mark> = { ...started.marks };
  let changed = false;
  const duties = (started.duties ?? []).map((d) => {
    const before: Record<string, Mark | null> = { ...d.before };
    let mine = false;
    for (const s of sessions) {
      const key = sessionKey(s.date, s.slotId);
      // Done once per class: whatever the student changes afterwards wins.
      if (s.date < d.from || s.date > d.to || key in before) continue;
      before[key] = marks[key] ?? null;
      if (marks[key] !== 'cancelled') marks[key] = d.credit;
      mine = true;
    }
    if (!mine) return d;
    changed = true;
    return { ...d, before };
  });
  return changed ? { ...started, marks, duties } : started;
}

export function addDuty(data: AppData, duty: Omit<DutyDays, 'before'>, today: IsoDate): AppData {
  const old = (data.duties ?? []).find((d) => d.id === duty.id);
  const without = removeDuty(data, duty.id);
  // Editing the days or the name never credits again what the student changed by hand.
  const changed = Object.entries(old?.before ?? {}).filter(([k]) => data.marks[k] !== old!.credit && k.slice(0, 10) >= duty.from && k.slice(0, 10) <= duty.to);
  return settle({ ...without, duties: [...(without.duties ?? []), changed.length ? { ...duty, before: Object.fromEntries(changed) } : duty] }, today);
}

/** Takes duty days away and puts back what was marked before them. */
export function removeDuty(data: AppData, id: string): AppData {
  const gone = (data.duties ?? []).find((d) => d.id === id);
  if (!gone) return data;
  const marks: Record<string, Mark> = { ...data.marks };
  let duties = (data.duties ?? []).filter((d) => d.id !== id);
  for (const [key, was] of Object.entries(gone.before ?? {})) {
    if (duties.some((d) => d.before && key in d.before)) {
      // Another duty covers this class too: it keeps the credit, and remembers the real mark.
      duties = duties.map((d) => (d.before && key in d.before ? { ...d, before: { ...d.before, [key]: was } } : d));
      continue;
    }
    if (marks[key] !== gone.credit) continue; // changed by the student since
    if (was) marks[key] = was;
    else delete marks[key];
  }
  return { ...data, marks, duties };
}

/** No numbers and no nagging until the student starts. */
export function startChill(data: AppData, today: IsoDate): AppData {
  return { ...data, chill: { since: data.chill?.since ?? today } };
}

/** Back to attending from a day: earlier unmarked classes were bunked. A later day keeps chill mode until then. */
export function startAttending(data: AppData, today: IsoDate, from: IsoDate): AppData {
  if (from > today) return { ...data, chill: { since: data.chill?.since ?? today, until: from } };
  const filled = pastUnmarked(buildModel(data, today), data, from).map((s) => sessionKey(s.date, s.slotId));
  const marks: Record<string, Mark> = { ...data.marks };
  for (const k of filled) marks[k] = 'missed';
  const { chill: _chill, ...rest } = data;
  // Starting again keeps the earlier gap, so "I did go to some" still works.
  return { ...rest, marks, comeback: { from, filled: [...new Set([...(data.comeback?.filled ?? []), ...filled])].sort() } };
}

export interface GapSubject {
  readonly subjectId: string;
  readonly keys: readonly string[];
  readonly went: number;
}

/** The classes counted as bunked at the start, per subject, and how many of them are now marked attended. */
export function gapBySubject(data: AppData, model: AttendanceModel): GapSubject[] {
  // Classes since marked "no class", leave, or credited by a duty aren't part of the count.
  const credited = new Set((data.duties ?? []).flatMap((d) => Object.keys(d.before ?? {})));
  const filled = new Set((data.comeback?.filled ?? []).filter((k) => !credited.has(k) && (data.marks[k] === 'attended' || data.marks[k] === 'missed')));
  const by = new Map<string, string[]>();
  for (const s of model.sessions) {
    const key = sessionKey(s.date, s.slotId);
    if (filled.has(key)) by.set(s.subjectId, [...(by.get(s.subjectId) ?? []), key]);
  }
  return data.subjects.flatMap((s) => {
    const keys = by.get(s.id);
    return keys ? [{ subjectId: s.id, keys, went: keys.filter((k) => data.marks[k] === 'attended').length }] : [];
  });
}

/** "I did go to 4 of those": the count is what matters, so it's spread evenly over the gap's classes. */
export function setGapWent(data: AppData, keys: readonly string[], went: number): AppData {
  const n = Math.max(0, Math.min(keys.length, went));
  const hit = new Set(Array.from({ length: n }, (_, i) => Math.floor(((i + 0.5) * keys.length) / n)));
  const marks: Record<string, Mark> = { ...data.marks };
  keys.forEach((k, i) => (marks[k] = hit.has(i) ? 'attended' : 'missed'));
  return { ...data, marks };
}

export interface ComebackPlan {
  readonly overall: Comeback;
  /** Lenient subjects are left out: nobody checks them. Hardest first. */
  readonly subjects: readonly (Comeback & { readonly subjectId: string })[];
}

const HARD = { out: 0, climbing: 1, safe: 2 } as const;

export function comebackPlan(data: AppData, model: AttendanceModel, today: IsoDate): ComebackPlan | null {
  if (!model.ready || !model.overall) return null;
  const trips = new Set(model.planned.map((s) => sessionKey(s.date, s.slotId)));
  const uncounted = new Set(model.granted.filter((g) => g.as === 'cancelled').map((g) => sessionKey(g.session.date, g.session.slotId)));
  const ahead = (keep: (s: PlannedSession) => boolean): ClassAhead[] =>
    model.sessions
      .filter((s) => s.date >= today && keep(s) && !data.marks[sessionKey(s.date, s.slotId)] && !uncounted.has(sessionKey(s.date, s.slotId)))
      .map((s) => ({ date: s.date, weight: s.weight, ...(trips.has(sessionKey(s.date, s.slotId)) ? { missed: true } : {}) }));
  const counted = data.subjects.filter(countsInOverall);
  const ids = new Set(counted.map((s) => s.id));
  const now = overallSubjectInputs(data, model.inputs);
  return {
    overall: comeback({ ...model.overall, minPercent: overallTarget(data) }, ahead((s) => ids.has(s.subjectId))),
    subjects: counted
      .filter((s) => now[s.id])
      .map((s) => ({ subjectId: s.id, ...comeback({ ...now[s.id]!, minPercent: subjectTarget(data, s) }, ahead((x) => x.subjectId === s.id)) }))
      .sort((a, b) => HARD[a.status] - HARD[b.status] || (b.inARow ?? 0) - (a.inARow ?? 0)),
  };
}

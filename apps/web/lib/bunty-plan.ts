'use client';

/**
 * Bunty's plan, shared by Today's workspace and the semester graph (ADR 0043, 0047), and the
 * "you vs Bunty" numbers per week or month that the graph draws as paired bars.
 */
import { useMemo } from 'react';
import { recommendDays, sessionKey, type DaysPlan, type ExcusedPolicy } from '@kyakaru/core/attendance';
import { addDays, weekdayOf, type IsoDate, type PlannedSession } from '@kyakaru/core/calendar';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
import { leaveOn, type AttendanceModel } from './model';
import type { AppData } from './store';

/** Bunty's plan from today to the last class day. Saved trips count as bunks. */
export function useBuntyPlan(model: AttendanceModel, data: AppData, today: IsoDate): DaysPlan {
  return useMemo(() => {
    if (!model.ready || !model.rules) return { days: [], after: {}, skipUnits: 0, goUnits: 0, mustUnits: 0 };
    const dates: IsoDate[] = [];
    for (let d = today < model.rules.semesterStart ? model.rules.semesterStart : today; d <= model.rules.lastTeachingDay; d = addDays(d, 1)) dates.push(d);
    const days = dates
      .filter((d) => !leaveOn(data, d))
      .map((date) => ({
        date,
        classes: model.sessions
          .filter((s) => s.date === date && !data.marks[sessionKey(s.date, s.slotId)])
          .map((s) => ({ id: s.slotId, subjectId: s.subjectId, weight: s.weight, ...(data.important?.[sessionKey(s.date, s.slotId)] ? { important: true } : {}) })),
      }));
    return recommendDays(model.planInputs, days, { reserve: data.semester?.reserve ?? 2 });
  }, [model, data, today]);
}

export interface PairPeriod {
  readonly start: IsoDate;
  readonly label: string;
  /** What you actually did (marked classes). */
  readonly went: number;
  readonly held: number;
  /** What Bunty said: classes he'd have you go to, out of those he gave a call on. */
  readonly buntyGo: number;
  readonly buntyOf: number;
  /** Whole period is after today: only Bunty's plan exists. */
  readonly future: boolean;
}

const weekStart = (d: IsoDate) => addDays(d, -((weekdayOf(d) + 6) % 7));

/**
 * Per week or month: your rate from marks, and Bunty's from his saved call on each marked class
 * (can skip = skip, anything else = go) plus his plan for classes still ahead.
 */
export function youVsBunty(opts: {
  sessions: readonly PlannedSession[];
  data: AppData;
  plan: DaysPlan;
  from: IsoDate;
  to: IsoDate;
  today: IsoDate;
  mode: 'week' | 'month';
  subjectId?: string;
  excused: ExcusedPolicy;
}): PairPeriod[] {
  const { sessions, data, plan, from, to, today, mode, subjectId, excused } = opts;
  const keyOf = (d: IsoDate) => (mode === 'week' ? weekStart(d) : `${d.slice(0, 7)}-01`);
  const map = new Map<IsoDate, { went: number; held: number; buntyGo: number; buntyOf: number }>();
  for (let d = keyOf(from); d <= to; d = mode === 'week' ? addDays(d, 7) : nextMonth(d)) map.set(d, { went: 0, held: 0, buntyGo: 0, buntyOf: 0 });
  for (const s of sessions) {
    if (subjectId && s.subjectId !== subjectId) continue;
    if (s.date < from || s.date > to) continue;
    const p = map.get(keyOf(s.date));
    if (!p) continue;
    const k = sessionKey(s.date, s.slotId);
    const mark = data.marks[k];
    const status = mark === 'excused' ? (excused === 'excluded' ? 'cancelled' : excused) : mark;
    if (status === 'attended' || status === 'missed') {
      p.held += s.weight;
      if (status === 'attended') p.went += s.weight;
      const said = data.advice?.[k];
      if (said) {
        p.buntyOf += s.weight;
        if (said !== 'can-skip') p.buntyGo += s.weight;
      }
    }
  }
  for (const d of plan.days) {
    const p = map.get(keyOf(d.date));
    if (!p || d.date > to) continue;
    for (const c of d.recommendation.classes) {
      if (subjectId && c.subjectId !== subjectId) continue;
      p.buntyOf += 1;
      if (c.recommend === 'attend') p.buntyGo += 1;
    }
  }
  return [...map.entries()].map(([start, v]) => ({
    start,
    label: mode === 'week' ? `${Number(start.slice(8, 10))} ${MONTHS[Number(start.slice(5, 7)) - 1]}` : MONTHS[Number(start.slice(5, 7)) - 1]!,
    ...v,
    future: start > today,
  }));
}

function nextMonth(d: IsoDate): IsoDate {
  const y = Number(d.slice(0, 4));
  const m = Number(d.slice(5, 7));
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

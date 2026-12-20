/**
 * What a trip does to attendance (ADR 0048, 0050): shared by Leave analysis, Holidays & exams
 * (the home-trip helper) and Bunty's warning when a risky trip is saved. All maths is core's.
 */
import { leaveImpact, leaveSessions, sessionKey, withPlannedLeave, type AttendanceInput, type LeaveImpact } from '@kyakaru/core/attendance';
import { addDays, type IsoDate, type PlannedSession } from '@kyakaru/core/calendar';
import { examLabel, examList, examPrediction } from './exams';
import { countsInOverall, overallTarget, type AttendanceModel } from './model';
import type { AppData } from './store';

/** Saved trips other than `exceptId`, as sessions, so a new plan stacks on top of trips already planned. */
export function otherPlanned(model: AttendanceModel, data: AppData, today: IsoDate, exceptId: string | null): PlannedSession[] {
  const seen = new Set<string>();
  return (data.leaves ?? [])
    .filter((l) => l.id !== exceptId)
    .flatMap((l) => leaveSessions(model.sessions, data.marks, l, today))
    .filter((s) => {
      const k = sessionKey(s.date, s.slotId);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

export function leaveOptions(data: AppData) {
  return {
    reserve: data.semester?.reserve ?? 2,
    overallSubjects: data.subjects.filter(countsInOverall).map((s) => s.id),
    overallMinPercent: overallTarget(data),
  };
}

export function impactOf(model: AttendanceModel, data: AppData, today: IsoDate, from: IsoDate, to: IsoDate, exceptId: string | null): LeaveImpact {
  const missed = leaveSessions(model.sessions, data.marks, { from, to }, today);
  const missedKeys = new Set(missed.map((s) => sessionKey(s.date, s.slotId)));
  const others = otherPlanned(model, data, today, exceptId).filter((s) => !missedKeys.has(sessionKey(s.date, s.slotId)));
  const base: Record<string, AttendanceInput> = others.length ? withPlannedLeave(model.inputs, others) : model.inputs;
  return leaveImpact(base, missed, leaveOptions(data));
}

/** An exam the dates overlap: your own exam dates first, then Bunty's guess for mid/end-sems. */
export function examClash(data: AppData, from: IsoDate, to: IsoDate): { label: string; from: IsoDate; to: IsoDate; guess: boolean } | null {
  const list = examList(data);
  for (const e of list) if (e.from <= to && e.to >= from) return { label: examLabel(e, list), from: e.from, to: e.to, guess: !!e.roughStart };
  for (const k of ['mid', 'end'] as const) {
    if (list.some((e) => e.kind === k)) continue;
    const p = examPrediction(data, k);
    if (p && p.start.from <= to && p.end.to >= from) return { label: k === 'end' ? 'End-sems' : 'Mid-sems', from: p.start.from, to: p.end.to, guess: p.confidence !== 'official' };
  }
  return null;
}

/**
 * Going home from `from`: the last day you can come back and still be fine ("Ja, ghar ja"),
 * and the last day that's possible with care. After that the target gets hard (ADR 0050).
 */
export function stayAdvice(model: AttendanceModel, data: AppData, today: IsoDate, from: IsoDate, exceptId: string | null, maxDays = 21) {
  let fineUntil: IsoDate | null = null;
  let carefulUntil: IsoDate | null = null;
  let firstClass: IsoDate | null = null;
  for (let k = 0; k < maxDays; k++) {
    const to = addDays(from, k);
    const impact = impactOf(model, data, today, from, to, exceptId);
    if (impact.classes > 0 && !firstClass) firstClass = to;
    if (impact.verdict === 'go') fineUntil = to;
    if (impact.verdict !== 'risky') carefulUntil = to;
    else break;
  }
  return { fineUntil, carefulUntil, firstClass };
}

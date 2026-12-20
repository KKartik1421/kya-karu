'use client';

/** Works out Bunty's reaction to a mark or a planned skip. The maths is core's (reaction.ts). */
import { attendanceInputs, reactToGo, reactToSkip, sessionKey, type AttendanceInput, type Reaction, type SessionStatus } from '@kyakaru/core/attendance';
import type { IsoDate, PlannedSession } from '@kyakaru/core/calendar';
import { subjectMin, subjectRules, type AttendanceModel } from './model';
import type { AppData } from './store';

export interface SubjectReaction {
  readonly subjectId: string;
  readonly name: string;
  readonly reaction: Reaction;
}

const nameOf = (data: AppData, id: string) => {
  const s = data.subjects.find((x) => x.id === id);
  return s?.code || s?.name || 'This class';
};

/** Bunty's reaction to marking one class as attended or missed, judged as if it wasn't marked yet. */
export function reactionForMark(data: AppData, model: AttendanceModel, session: PlannedSession, mark: Exclude<SessionStatus, 'unmarked'> | null, today: IsoDate): SubjectReaction | null {
  if (mark !== 'missed' && mark !== 'attended') return null;
  const subject = data.subjects.find((s) => s.id === session.subjectId);
  if (!subject) return null;
  const marks = { ...data.marks };
  delete marks[sessionKey(session.date, session.slotId)];
  const before = attendanceInputs(model.sessions, marks, subjectRules(data), today, data.semester?.excused ?? 'excluded')[subject.id];
  if (!before) return null;
  const important = data.important?.[sessionKey(session.date, session.slotId)] === true;
  const params = { before, weight: session.weight, collegeMin: subjectMin(data, subject), reserve: data.semester?.reserve ?? 2, ...(important ? { important } : {}) };
  const reaction = mark === 'missed' ? reactToSkip(params) : reactToGo(params);
  return reaction ? { subjectId: subject.id, name: nameOf(data, subject.id), reaction } : null;
}

/** Bunty's reaction to switching an upcoming class to "Skip" in the day planner. */
export function reactionForPlannedSkip(data: AppData, before: AttendanceInput, subjectId: string, weight: number, important = false): SubjectReaction | null {
  const subject = data.subjects.find((s) => s.id === subjectId);
  if (!subject) return null;
  const reaction = reactToSkip({ before, weight, collegeMin: subjectMin(data, subject), reserve: data.semester?.reserve ?? 2, ...(important ? { important } : {}) });
  return { subjectId, name: nameOf(data, subjectId), reaction };
}

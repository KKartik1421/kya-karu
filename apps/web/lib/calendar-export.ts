/**
 * The student's classes, days off, exams and trip reminders as calendar events, for a .ics
 * file they add to Google, Apple or Outlook calendar (ADR 0031). Everything comes from the
 * same model as the Today screen; nothing is sent anywhere.
 */
import { sessionKey } from '@kyakaru/core/attendance';
import { addDays, compareDates, toIcs, type IcsEvent, type IsoDate } from '@kyakaru/core/calendar';
import { examPrediction } from './exams';
import { tripBookings, tripName } from './trips';
import { reminderPrefs } from './reminders';
import { allEntries, type AttendanceModel } from './model';
import type { AppData, CalendarExportOptions } from './store';

/** `remindBefore`: minutes before each class for a reminder; null for none. */
export type ExportOptions = CalendarExportOptions;

export const DEFAULT_EXPORT: ExportOptions = { classes: true, daysOff: true, exams: true, trips: true, remindBefore: null, evening: true };

export interface ExportSummary {
  readonly classes: number;
  readonly daysOff: number;
  readonly exams: number;
  readonly reminders: number;
  readonly until: IsoDate | null;
}

const uid = (...parts: string[]) => `${parts.join('-').replace(/[^A-Za-z0-9-]/g, '')}@kyakaru`;
const inLeave = (date: IsoDate, data: AppData) => (data.leaves ?? []).some((l) => l.from <= date && date <= l.to);

/** Events from today to the end of the semester (exams and the trip home after it). */
export function calendarEvents(data: AppData, model: AttendanceModel, today: IsoDate, options: ExportOptions): { events: IcsEvent[]; summary: ExportSummary } {
  const events: IcsEvent[] = [];
  const counts = { classes: 0, daysOff: 0, exams: 0, reminders: 0 };
  const subjects = new Map(data.subjects.map((s) => [s.id, s]));
  const rooms = new Map(data.slots.map((s) => [s.id, s.room]));

  if (options.classes) {
    for (const s of model.sessions) {
      if (s.date < today || inLeave(s.date, data)) continue;
      const subject = subjects.get(s.subjectId);
      if (!subject) continue;
      const test = !!data.important?.[sessionKey(s.date, s.slotId)];
      const notes = [
        test ? '⭐ Test / viva / submission: must go.' : '',
        s.weight > 1 ? `Counts as ${s.weight} classes.` : '',
        subject.relaxed ? 'Lenient professor.' : '',
        'Mark it in KYA KARU after class.',
      ].filter(Boolean);
      const room = rooms.get(s.slotId);
      events.push({
        uid: uid('class', s.date, s.slotId),
        title: `${test ? '⭐ ' : ''}${subject.name}${subject.code ? ` (${subject.code})` : ''}`,
        date: s.date,
        start: s.start,
        end: s.end,
        ...(room ? { location: room } : {}),
        description: notes.join('\n'),
        ...(options.remindBefore !== null ? { alarmMinutesBefore: options.remindBefore } : {}),
      });
      counts.classes++;
      if (options.remindBefore !== null) counts.reminders++;
    }
  }

  // Evening reminder (ADR 0033): rings at the chosen time on every class day, even with the app closed.
  if (options.evening && reminderPrefs(data).evening) {
    const time = reminderPrefs(data).time;
    const [h, m] = time.split(':').map(Number) as [number, number];
    const endMin = Math.min(h * 60 + m + 15, 23 * 60 + 59);
    const end = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}`;
    const days = [...new Set(model.sessions.filter((s) => s.date >= today && !inLeave(s.date, data)).map((s) => s.date))];
    for (const date of days) {
      events.push({ uid: uid('mark', date), title: '📝 Mark today’s classes · KYA KARU', date, start: time, end, alarmMinutesBefore: 0, description: 'Open KYA KARU and mark today’s classes. Takes 10 seconds, keeps your safe bunks right.' });
      counts.reminders++;
    }
  }

  const end = data.semester ? addDays(data.semester.lastTeachingDay, 90) : today;
  for (const e of allEntries(data)) {
    if (compareDates(e.to, today) < 0 || compareDates(e.from, end) > 0) continue;
    const isExam = e.kind === 'exam-period';
    if (isExam ? !options.exams : !options.daysOff) continue;
    const title =
      e.kind === 'exam-period' ? `📝 ${e.name}` : e.kind === 'working-day' ? `📚 ${e.name} (classes)` : e.kind === 'vacation' ? `🏖️ ${e.name}` : `🪔 ${e.name}${'local' in e && e.local ? ' (local holiday)' : ''}`;
    events.push({ uid: uid('day', e.kind, e.from, e.name), title, date: e.from, lastDay: e.to, description: e.kind === 'working-day' ? 'Extra working day: classes as per the timetable.' : 'No regular classes.' });
    if (isExam) counts.exams++;
    else counts.daysOff++;
  }

  if (options.exams || options.trips) {
    const p = examPrediction(data, 'end');
    if (p && options.exams && p.confidence !== 'official') {
      events.push({
        uid: uid('likely-exams', p.start.from),
        title: '📝 End-sem exams (likely)',
        date: p.start.from,
        lastDay: p.end.to,
        description: 'Bunty’s prediction from past schedules, not official. The exact dates come with the official date sheet.',
      });
      counts.exams++;
    }
    // Booking reminders for each trip added in Holidays & exams (ADR 0049).
    if (options.trips) {
      const mode = data.travel?.mode === 'bus' ? 'Bus' : 'Train';
      for (const { trip, plan } of tripBookings(data, today)) {
        if (plan.status === 'not-yet') {
          events.push({
            uid: uid('booking', trip.id),
            title: `🎫 ${mode} booking opens: ${tripName(trip)}`,
            date: plan.opensOn,
            alarmAt: '07:45',
            description: `Book for ${plan.travel}${mode === 'Train' ? ' (opens 8 AM on IRCTC)' : ''}.`,
          });
          counts.reminders++;
        }
        if (plan.tatkalOn) {
          events.push({ uid: uid('tatkal', trip.id), title: `🚆 Tatkal opens: ${tripName(trip)}`, date: plan.tatkalOn, alarmAt: '09:45', description: 'Tatkal: 10 AM for AC, 11 AM for non-AC.' });
          counts.reminders++;
        }
      }
    }
  }

  if (options.trips) {
    for (const l of data.leaves ?? []) {
      if (compareDates(l.to, today) < 0) continue;
      events.push({ uid: uid('trip', l.id), title: `🏠 ${l.name}`, date: l.from, lastDay: l.to, description: 'A trip or day off in KYA KARU.' });
    }
  }

  const last = events.reduce<IsoDate | null>((m, e) => {
    const d = e.lastDay ?? e.date;
    return !m || d > m ? d : m;
  }, null);
  return { events: events.sort((a, b) => compareDates(a.date, b.date) || (a.start ?? '').localeCompare(b.start ?? '')), summary: { ...counts, until: last } };
}

/** The file, stamped now. */
export function calendarFile(name: string, events: readonly IcsEvent[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return toIcs({ name, description: 'Classes, holidays and exams from KYA KARU', events }, stamp);
}

/**
 * Has anything changed since the calendar was added? Events are rebuilt as of that day, so
 * classes that have simply passed don't count as a change.
 */
export function exportIsStale(data: AppData, model: AttendanceModel): boolean {
  const last = data.calendarExport;
  if (!last || !model.ready) return false;
  return eventsFingerprint(calendarEvents(data, model, last.at, last.options).events) !== last.fingerprint;
}

/** A short fingerprint of the events, to notice when the saved calendar is out of date. */
export function eventsFingerprint(events: readonly IcsEvent[]): string {
  const text = JSON.stringify(events);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

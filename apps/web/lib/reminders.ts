/**
 * Evening reminder and ticket-booking reminders (ADR 0033). Pure: given the data, the
 * model and the time now, which reminders are due. The ReminderHost shows them as Bunty
 * pop-ups (and phone notifications when allowed); the calendar file carries the same
 * evening reminder so it rings even when KYA KARU is closed.
 */
import { sessionKey } from '@kyakaru/core/attendance';
import { addDays, type IsoDate } from '@kyakaru/core/calendar';
import { tripBookings, tripName } from './trips';
import { isChill, type AttendanceModel } from './model';
import type { AppData, ReminderPrefs } from './store';

export const DEFAULT_REMINDERS: ReminderPrefs = { evening: true, time: '20:00', booking: true, notify: false };

export function reminderPrefs(data: AppData): ReminderPrefs {
  return { ...DEFAULT_REMINDERS, ...data.reminders };
}

export interface DueReminder {
  /** Shown once per key. */
  readonly key: string;
  readonly kind: 'mark' | 'booking' | 'tatkal';
  readonly title: string;
  readonly text: string;
  readonly href: string;
}

const inLeave = (date: IsoDate, data: AppData) => (data.leaves ?? []).some((l) => l.from <= date && date <= l.to);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

/** Today's classes not marked yet (classes inside a saved trip don't count). */
export function unmarkedToday(data: AppData, model: AttendanceModel, today: IsoDate): number {
  if (!model.ready || inLeave(today, data) || isChill(data, today)) return 0;
  return model.open.filter((s) => s.date === today && !data.marks[sessionKey(s.date, s.slotId)]).length;
}

/**
 * Reminders due at `today` / `time` (HH:MM, 24 h). Already-shown keys are left out.
 * Evening: from the chosen time until midnight, if any of today's classes is unmarked.
 * Booking: the evening before booking opens (from the chosen time) and that morning until noon.
 */
export function dueReminders(data: AppData, model: AttendanceModel, today: IsoDate, time: string, shown: ReadonlySet<string>, en: boolean): DueReminder[] {
  const prefs = reminderPrefs(data);
  const out: DueReminder[] = [];

  if (prefs.evening && time >= prefs.time) {
    const n = unmarkedToday(data, model, today);
    if (n > 0) {
      out.push({
        key: `mark@${today}`,
        kind: 'mark',
        title: en ? 'Mark today’s classes 📝' : 'Aaj ki classes mark kar 📝',
        text: en
          ? `${n} class${n === 1 ? '' : 'es'} from today ${n === 1 ? 'isn’t' : 'aren’t'} marked. Takes 10 seconds, keeps your bunks right.`
          : `Aaj ki ${n} class${n === 1 ? '' : 'es'} abhi mark nahi hui. 10 second lagenge, bunks sahi rahenge.`,
        href: '/attendance',
      });
    }
  }

  // Ticket booking for each trip added in Holidays & exams (ADR 0049).
  if (prefs.booking) {
    const mode = data.travel?.mode ?? 'train';
    const ticket = mode === 'bus' ? 'Bus' : 'Train';
    const morning = time < '12:00';
    for (const { trip, plan } of tripBookings(data, today)) {
      const opens = plan.opensOn;
      const href = `/attendance/leave?trip=${trip.id}`;
      if ((opens === addDays(today, 1) && time >= prefs.time) || (opens === today && morning)) {
        const tomorrow = opens !== today;
        out.push({
          key: `booking@${trip.id}@${opens}`,
          kind: 'booking',
          title: en ? `${ticket} booking opens ${tomorrow ? 'tomorrow' : 'today'} 🎫` : `${ticket} booking ${tomorrow ? 'kal' : 'aaj'} khulegi 🎫`,
          text: en
            ? `${tripName(trip)}, ${short(plan.travel)}${mode === 'train' ? '. IRCTC opens at 8 AM' : ''}.`
            : `${tripName(trip)}, ${short(plan.travel)}${mode === 'train' ? '. IRCTC pe 8 AM se' : ''}.`,
          href,
        });
      }
      if (plan.tatkalOn && plan.tatkalOn === today && morning) {
        out.push({
          key: `tatkal@${trip.id}@${today}`,
          kind: 'tatkal',
          title: en ? 'Tatkal opens today 🚆' : 'Aaj Tatkal khulega 🚆',
          text: en ? `No ticket for ${tripName(trip)} yet? Tatkal: 10 AM for AC, 11 AM for non-AC.` : `${tripName(trip)} ka ticket nahi mila? Tatkal: AC 10 baje, non-AC 11 baje.`,
          href,
        });
      }
    }
  }

  return out.filter((r) => !shown.has(r.key));
}

const SHOWN_KEY = 'kyakaru:reminded';

/** Keys already shown on this device (the last 60 are kept). */
export function shownReminders(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SHOWN_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function markShown(keys: readonly string[]): void {
  const all = [...shownReminders(), ...keys];
  localStorage.setItem(SHOWN_KEY, JSON.stringify(all.slice(-60)));
}

/**
 * Bunty in the whole browser (ADR 0051, trimmed by ADR 0052). Three reminders only:
 *
 * 1. Morning (at the time the student picks in the extension): today's must-go classes with times.
 * 2. Evening (Bunty's reminder time): mark today's classes on KYA KARU.
 * 3. Two days before a trip (morning): book your tickets now.
 *
 * Not tied to each class's time: one calm nudge in the morning, one in the evening. Pure: same
 * data in, same list out. The list goes only to the extension on this device.
 */
import { sessionKey, type DaysPlan } from '@kyakaru/core/attendance';
import { addDays, compareDates, type IsoDate } from '@kyakaru/core/calendar';
import { buntyPrefs } from './bunty';
import { dutyOn, isChill, leaveOn, type AttendanceModel } from './model';
import { reminderPrefs } from './reminders';
import { tripName } from './trips';
import type { AppData } from './store';

export interface FeedItem {
  readonly id: string;
  readonly date: IsoDate;
  /** "morning" = the morning time set in the extension; else "HH:MM". */
  readonly when: 'morning' | string;
  readonly title: string;
  readonly body: string;
  /** Where "More details" goes, on the KYA KARU site. */
  readonly path: string;
  /** The day's plan: the extension may send it the night before or before the first class instead. */
  readonly plan?: true;
  /** First class still to mark that day ("HH:MM"), for "before my first class". */
  readonly first?: string;
  /** The plan's title when it goes out the night before ("Kal…" instead of "Aaj…"). */
  readonly nightTitle?: string;
}

const DAYS = 7;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const short = (d: IsoDate) => `${WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()]}, ${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const clock = (hhmm: string) => {
  const h = Number(hhmm.slice(0, 2));
  return `${h % 12 || 12}:${hhmm.slice(3, 5)}${h < 12 ? ' AM' : ' PM'}`;
};

/**
 * The morning part of the list, shown inside the app when nothing outside can (the download version,
 * ADR 0064): today's plan until noon, "book your tickets" all day. Each once.
 */
export function morningInApp(feed: readonly FeedItem[], today: IsoDate, time: string, shown: ReadonlySet<string>): FeedItem[] {
  if (time < '05:00') return [];
  return feed.filter((i) => i.when === 'morning' && i.date === today && (time < '12:00' || i.id.startsWith('trip@')) && !shown.has(i.id));
}

export function buildBrowserFeed(data: AppData, model: AttendanceModel, plan: DaysPlan, today: IsoDate): FeedItem[] {
  if (!model.ready || buntyPrefs(data).mode === 'off') return [];
  const en = buntyPrefs(data).lang === 'english';
  const prefs = reminderPrefs(data);
  const end = addDays(today, DAYS);
  const nameOf = (id: string) => {
    const s = data.subjects.find((x) => x.id === id);
    return s?.code || s?.name || 'Class';
  };
  const out: FeedItem[] = [];

  // Chill mode: nothing until the day the student starts (ADR 0061).
  const chill = isChill(data, today);
  const starts = data.chill?.until;
  if (chill && starts && starts <= end) {
    out.push({ id: `start@${starts}`, date: starts, when: 'morning', title: en ? 'Your comeback starts today 🚀' : 'Aaj se comeback start 🚀', body: en ? 'Open KYA KARU: Bunty has your plan ready.' : 'KYA KARU khol, plan ready hai.', path: '/attendance#comeback' });
  }
  // Attendance given: one calm line that morning, nothing to mark.
  for (let d = today; !chill && d <= end; d = addDays(d, 1)) {
    const duty = dutyOn(data, d);
    if (duty?.credit !== 'attended' || leaveOn(data, d) || !model.sessions.some((s) => s.date === d)) continue;
    out.push({
      id: `given@${d}`,
      date: d,
      when: 'morning',
      title: en ? `${duty.name} today: attendance is given 🎓` : `Aaj ${duty.name}: attendance mil rahi hai 🎓`,
      body: en ? 'No class to worry about, nothing to mark.' : 'Class ki tension nahi, kuch mark nahi karna.',
      path: '/attendance',
    });
  }
  for (const day of chill ? [] : plan.days) {
    if (day.date > end) break;
    if (leaveOn(data, day.date)) continue;
    const sessions = model.open.filter((s) => s.date === day.date && !data.marks[sessionKey(s.date, s.slotId)]).sort((a, b) => a.start.localeCompare(b.start));
    if (!sessions.length) continue;
    const mustIds = new Set(day.recommendation.classes.filter((c) => c.verdict === 'must-go').map((c) => `${c.classId}|${c.subjectId}`));
    const must = sessions.filter((s) => mustIds.has(`${s.slotId}|${s.subjectId}`));
    const skips = day.recommendation.classes.filter((c) => c.recommend === 'skip').length;
    const list = must.map((s) => `${nameOf(s.subjectId)} ${clock(s.start)}`).join(' · ');

    // 1. Morning: today's must-go classes with their times.
    out.push({
      id: `morning@${day.date}`,
      date: day.date,
      when: 'morning',
      title: must.length ? (en ? `Today, don’t miss: ${must.length} class${must.length === 1 ? '' : 'es'} ⏰` : `Aaj ye classes zaroori ⏰`) : en ? `Today: ${sessions.length} class${sessions.length === 1 ? '' : 'es'}, nothing must-go 😎` : `Aaj ${sessions.length} class${sessions.length === 1 ? '' : 'es'}, koi zaroori nahi 😎`,
      body: must.length
        ? `${list}${skips ? (en ? ` · ${skips} you can skip` : ` · ${skips} skip kar sakta hai`) : ''}`
        : en ? `First one at ${clock(sessions[0]!.start)}. Your call today.` : `Pehli ${clock(sessions[0]!.start)} baje. Aaj teri marzi.`,
      path: '/attendance',
      plan: true,
      first: sessions[0]!.start,
      nightTitle: must.length ? (en ? `Tomorrow, don’t miss: ${must.length} class${must.length === 1 ? '' : 'es'} ⏰` : `Kal ye classes zaroori ⏰`) : en ? `Tomorrow: ${sessions.length} class${sessions.length === 1 ? '' : 'es'}, nothing must-go 😎` : `Kal ${sessions.length} class${sessions.length === 1 ? '' : 'es'}, koi zaroori nahi 😎`,
    });

    // 2. Evening: mark today's classes (dropped by itself once they're marked: the list is rebuilt).
    if (prefs.evening) {
      out.push({
        id: `mark@${day.date}`,
        date: day.date,
        when: prefs.time,
        title: en ? 'Mark today’s classes 📝' : 'Aaj ki classes mark kar 📝',
        body: en ? `${sessions.length} class${sessions.length === 1 ? '' : 'es'} to mark on KYA KARU. 10 seconds.` : `KYA KARU pe ${sessions.length} class${sessions.length === 1 ? '' : 'es'} mark kar. 10 second.`,
        path: '/attendance',
      });
    }
  }

  // 3. Two days before a trip, in the morning: book your tickets now.
  for (const t of data.leaves ?? []) {
    if (compareDates(t.from, today) <= 0) continue;
    const date = addDays(t.from, -2) < today ? today : addDays(t.from, -2);
    if (date > end) continue;
    out.push({
      id: `trip@${t.id}`,
      date,
      when: 'morning',
      title: en ? `Trip on ${short(t.from)}: book your tickets now 🎫` : `${short(t.from)} ko trip: ticket abhi book kar 🎫`,
      body: en ? `${tripName(t)}, ${short(t.from)} – ${short(t.to)}. Not booked yet? Do it today.` : `${tripName(t)}, ${short(t.from)} – ${short(t.to)}. Book nahi kiya? Aaj kar le.`,
      path: `/attendance/leave?trip=${t.id}`,
    });
  }

  return out.sort((a, b) => (a.date + (a.when === 'morning' ? '00:00' : a.when)).localeCompare(b.date + (b.when === 'morning' ? '00:00' : b.when))).slice(0, 40);
}

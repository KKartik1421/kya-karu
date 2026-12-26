/**
 * Bunty on Telegram (ADR 0056): what the app hands the bot, and how taps from Telegram come back.
 *
 * The feed is the next 7 days of Bunty's plan, worked out here (the maths stays in tested code on
 * the student's device); the bot only formats and sends it. Taps and typed marks come back as an
 * inbox the app applies the next time it's open, exactly as if the student marked on Today.
 */
import { sessionKey, type DaysPlan, type Verdict } from '@kyakaru/core/attendance';
import type { BotCall, BotDay, BotFeed, BotMark, BotPrefs, InboxItem } from '@kyakaru/core/bot';
import { DEFAULT_BOT_PREFS } from '@kyakaru/core/bot';
import { addDays, compareDates, type IsoDate } from '@kyakaru/core/calendar';
import { percent, safeSkips } from '@kyakaru/core/attendance';
import { buntyPrefs } from './bunty';
import { buntyReply } from './bunty-chat';
import { dutyOn, isChill, leaveOn, localToday, type AttendanceModel } from './model';
import { tripName } from './trips';
import { newId, type AppData } from './store';

const DAYS = 7;
/** Past days the bot keeps for /mark (a missed Friday evening still works on Monday). */
const BACK_DAYS = 3;

export interface TelegramLink {
  /** Secret that lets this account read and change its bot connection. Kept on the device only. */
  readonly token: string;
  readonly connected?: boolean;
  readonly firstName?: string;
  readonly prefs?: BotPrefs;
}

export const botPrefs = (data: AppData): BotPrefs => ({ ...DEFAULT_BOT_PREFS, ...data.telegram?.prefs });

const callOf = (verdict: Verdict, recommend: 'attend' | 'skip'): BotCall =>
  verdict === 'must-go' ? 'must' : verdict === 'your-call' ? 'choice' : recommend === 'skip' ? 'skip' : 'go';

export const ADVICE_OF: Record<BotCall, Verdict> = { must: 'must-go', go: 'your-call', choice: 'your-call', skip: 'can-skip' };

export function buildBotFeed(data: AppData, model: AttendanceModel, plan: DaysPlan, today: IsoDate): BotFeed {
  const lang = buntyPrefs(data).lang;
  const en = lang === 'english';
  if (!model.ready) return { v: 1, lang, days: [], trips: [] };
  const end = addDays(today, DAYS - 1);
  const nameOf = (id: string) => {
    const s = data.subjects.find((x) => x.id === id);
    return s?.code || s?.name || 'Class';
  };
  // Chill mode: quiet until the day the student starts; /routine still answers (ADR 0061).
  const chill = isChill(data, today);
  const starts = data.chill?.until;
  const quietOn = (date: IsoDate) => chill && (!starts || date < starts);
  const days: BotDay[] = [];
  // The last 3 days too, so /mark in Telegram can catch up a missed evening (Friday's, on a Monday).
  for (let date = addDays(today, -BACK_DAYS); date <= end; date = addDays(date, 1)) {
    const past = compareDates(date, today) < 0;
    const sessions = model.sessions.filter((s) => s.date === date).sort((a, b) => a.start.localeCompare(b.start));
    const rec = plan.days.find((d) => d.date === date)?.recommendation;
    // Attendance is given that day: one line instead of a plan, and nothing to mark.
    const duty = past ? undefined : dutyOn(data, date);
    const given = duty?.credit === 'attended' && sessions.length > 0;
    const classes = (given ? [] : sessions).map((s) => {
      const key = sessionKey(s.date, s.slotId);
      const mark = data.marks[key] as BotMark | undefined;
      const r = rec?.classes.find((c) => c.classId === s.slotId);
      return {
        key,
        name: nameOf(s.subjectId),
        start: s.start,
        call: r ? callOf(r.verdict, r.recommend) : ('go' as const),
        ...(data.important?.[key] ? { important: true } : {}),
        ...(mark ? { mark } : {}),
      };
    });
    const notes: string[] = given ? [en ? `🎓 ${duty!.name}: attendance is given, no class to worry about` : `🎓 ${duty!.name}: attendance mil rahi hai, class ki tension nahi`] : [];
    if (starts === date) notes.push(en ? '🚀 Your comeback starts today' : '🚀 Aaj se comeback start');
    const tomorrow = addDays(date, 1);
    for (const e of past ? [] : model.entries) {
      if (e.from !== tomorrow) continue;
      if (e.kind === 'holiday' || e.kind === 'vacation') notes.push(en ? `Tomorrow is a holiday: ${e.name} 🏖️` : `Kal chhutti: ${e.name} 🏖️`);
      if (e.kind === 'exam-period') notes.push(en ? `${e.name} starts tomorrow 📝` : `${e.name} kal se shuru 📝`);
    }
    if (!classes.length && !notes.length) continue;
    if (past && classes.every((c) => c.mark)) continue; // nothing left to mark there
    days.push({ date, classes, ...(notes.length ? { notes: notes.slice(0, 3) } : {}), ...(quietOn(date) || leaveOn(data, date) || (duty && !given) ? { away: true } : {}) });
  }

  const trips = (data.leaves ?? [])
    .filter((t) => compareDates(t.from, today) >= 0)
    .slice(0, 10)
    .map((t) => ({ id: t.id, name: tripName(t), from: t.from, to: t.to }));

  const o = model.planOverall;
  const pct = o ? percent(o.attended, o.held) : null;
  const summary = o && pct !== null && !chill ? (en ? `Overall ${Math.floor(pct)}% · ${Math.max(0, safeSkips(o))} safe bunks left` : `Overall ${Math.floor(pct)}% · ${Math.max(0, safeSkips(o))} safe bunk bache`) : undefined;
  return { v: 1, lang, days, trips, until: end, ...(chill && !starts ? { quiet: true } : {}), ...(summary ? { summary } : {}) };
}

export interface Applied {
  readonly data: AppData;
  /** How many classes got marked, holidays added, and typed messages understood. */
  readonly marked: number;
  readonly holidays: number;
  readonly texts: number;
  /** Taps for a day that hasn't come yet: kept on the bot, applied on that day. */
  readonly held: readonly string[];
}

/**
 * Applies taps and typed marks from Telegram, oldest first. A later tap on the same class wins.
 * Bunty's call from the feed is kept as his advice, like marking on Today.
 */
export function applyInbox(start: AppData, inbox: readonly InboxItem[], feed: BotFeed, today: IsoDate, model: AttendanceModel): Applied {
  let data = start;
  let marked = 0;
  let holidays = 0;
  let texts = 0;
  const held: string[] = [];
  const calls = new Map(feed.days.flatMap((d) => d.classes.map((c) => [c.key, c.call] as const)));
  const sessionKeys = new Set(model.sessions.map((s) => sessionKey(s.date, s.slotId)));
  const mark = (d: AppData, key: string, m: BotMark): AppData => {
    if (!sessionKeys.has(key) || compareDates(key.slice(0, 10), today) > 0) return d;
    marked++;
    const call = calls.get(key);
    return {
      ...d,
      marks: { ...d.marks, [key]: m },
      ...(call && !d.advice?.[key] ? { advice: { ...d.advice, [key]: ADVICE_OF[call] } } : {}),
    };
  };
  for (const item of [...inbox].sort((a, b) => a.at.localeCompare(b.at))) {
    // A preview of a coming day: wait for that day, keep it on the bot till then.
    const day = item.kind === 'mark' ? item.key.slice(0, 10) : item.kind === 'day' ? item.date : null;
    if (day && compareDates(day, today) > 0) {
      held.push(item.id);
      continue;
    }
    if (item.kind === 'plan-at') {
      // Picked in Telegram ("Roz ka plan kab bheju?"): the app keeps the same choice.
      const tg = data.telegram;
      if (tg) data = { ...data, telegram: { ...tg, prefs: { ...botPrefs(data), planAt: item.planAt } } };
      continue;
    }
    if (item.kind === 'mark') data = mark(data, item.key, item.mark);
    else if (item.kind === 'day') {
      if (compareDates(item.date, today) > 0) continue;
      if (item.mark === 'holiday') {
        const date = item.date;
        if (!data.entries.some((e) => e.kind === 'holiday' && e.from <= date && e.to >= date)) {
          data = { ...data, entries: [...data.entries, { id: newId('today'), kind: 'holiday', name: buntyPrefs(data).lang === 'english' ? 'Holiday (from Telegram)' : 'Chhutti (Telegram se)', from: date, to: date, source: 'manual' }] };
          holidays++;
        }
      } else {
        for (const s of model.sessions) if (s.date === item.date) data = mark(data, sessionKey(s.date, s.slotId), item.mark);
      }
    } else {
      // Typed: Bunty's own phrases understand it ("aaj DBMS nahi gaya"); no AI, nothing sent anywhere.
      // "aaj" means the day it was typed, not the day the app is opened.
      const typed = localToday(new Date(item.at));
      const r = buntyReply(item.text, data, typed < today ? typed : today);
      if (r.change) {
        data = r.change(data);
        texts++;
      }
    }
  }
  return { data, marked, holidays, texts, held };
}

export const newTelegramToken = (): string => newId('tg');

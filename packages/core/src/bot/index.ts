/**
 * Bunty on Telegram (ADR 0056): the pure part, shared by the app (which builds the feed) and the
 * bot service (which sends it). No I/O.
 *
 * The bot only reminds and records:
 *  1. Morning, at the time the student picks: today's classes with Bunty's call on each.
 *  2. Before a trip (as many days before as the student picks), in the morning: book tickets.
 *  3. Evening, at the time the student picks: buttons to mark today's classes. A tap is recorded
 *     silently; the app applies it the next time it's open.
 * It never chats.
 */

export type BotLang = 'hinglish' | 'english';

/** Bunty's call on one class: must go, his advice to go, the student's call, or safe to skip. */
export type BotCall = 'must' | 'go' | 'choice' | 'skip';

/** What a Telegram button records. `holiday` is for the whole day. */
export type BotMark = 'attended' | 'missed' | 'cancelled' | 'excused';

export interface BotClass {
  /** The app's session key (date|slot). */
  readonly key: string;
  readonly name: string;
  /** "HH:MM", 24-hour. */
  readonly start: string;
  readonly call: BotCall;
  /** A test or anything the student starred: always shown with ⭐. */
  readonly important?: boolean;
  /** Already marked in the app. */
  readonly mark?: BotMark;
}

export interface BotDay {
  readonly date: string;
  readonly classes: readonly BotClass[];
  /** Short urgent lines for this morning: "Kal chhutti: Diwali 🪔", "Mid-sem 1 kal se 📝". */
  readonly notes?: readonly string[];
  /** The student is away on a saved trip: no messages. */
  readonly away?: boolean;
}

export interface BotTrip {
  readonly id: string;
  readonly name: string;
  readonly from: string;
  readonly to: string;
}

/** What the app hands the bot: the next 7 days, built from Bunty's plan. */
export interface BotFeed {
  readonly v: 1;
  readonly lang: BotLang;
  readonly days: readonly BotDay[];
  readonly trips: readonly BotTrip[];
  /** One line for the morning message's foot: "Overall 82% · 9 safe bunks". */
  readonly summary?: string;
  /** The last date this feed covers. Days with no classes aren't listed, so the last day isn't it. */
  readonly until?: string;
  /** Chill mode (ADR 0061): the student isn't attending, so nothing is sent unless they ask. */
  readonly quiet?: boolean;
}

/**
 * When the day's plan arrives (founder, 2026-12-20): the night before, at a fixed morning time, or a
 * set time before the first class (the timetable knows when that is).
 */
export type PlanAt = 'night' | 'morning' | 'before';

export interface BotPrefs {
  readonly morningOn: boolean;
  /** "HH:MM": the plan time when `planAt` is "morning"; trip reminders use it too. */
  readonly morning: string;
  /** Missing means "morning" (links made before the choice existed). */
  readonly planAt?: PlanAt;
  /** "HH:MM" the night before, when `planAt` is "night". */
  readonly night?: string;
  /** Minutes before the first class, when `planAt` is "before". */
  readonly beforeMins?: number;
  readonly eveningOn: boolean;
  readonly evening: string;
  readonly tripOn: boolean;
  /** Days before a trip to remind about tickets. */
  readonly tripDays: number;
  /** IANA time zone; India by default. */
  readonly tz: string;
}

export const DEFAULT_BOT_PREFS: BotPrefs = {
  morningOn: true,
  morning: '07:30',
  planAt: 'morning',
  night: '21:30',
  beforeMins: 60,
  eveningOn: true,
  evening: '20:00',
  tripOn: true,
  tripDays: 2,
  tz: 'Asia/Kolkata',
};

export interface BotButton {
  readonly text: string;
  /** Telegram allows 64 bytes. */
  readonly data: string;
}

export interface BotMessage {
  /** Sent once per key. */
  readonly key: string;
  /** Telegram HTML. */
  readonly html: string;
  readonly buttons?: readonly (readonly BotButton[])[];
  /** For the evening message: the day its buttons mark. */
  readonly markDate?: string;
}

/** Something the student did in Telegram, waiting for the app to apply it. */
export type InboxItem =
  | { readonly id: string; readonly at: string; readonly kind: 'mark'; readonly key: string; readonly mark: BotMark }
  | { readonly id: string; readonly at: string; readonly kind: 'day'; readonly date: string; readonly mark: BotMark | 'holiday' }
  | { readonly id: string; readonly at: string; readonly kind: 'text'; readonly text: string }
  /** The student picked when the plan arrives, in Telegram. */
  | { readonly id: string; readonly at: string; readonly kind: 'plan-at'; readonly planAt: PlanAt };

// ---------------------------------------------------------------- time

/** Today's date and time in the student's time zone. */
export function localNow(at: Date, tz: string): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export function addDaysIso(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const shortDate = (d: string) => `${WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()]}, ${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
export const clock12 = (hhmm: string) => {
  const h = Number(hhmm.slice(0, 2));
  return `${h % 12 || 12}:${hhmm.slice(3, 5)} ${h < 12 ? 'AM' : 'PM'}`;
};

/** Escape text for Telegram HTML. */
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------------------------------------------------------------- messages

const CALL: Record<BotCall, { dot: string; hinglish: string; english: string }> = {
  must: { dot: '🔴', hinglish: 'jaana padega', english: 'must go' },
  go: { dot: '🟠', hinglish: 'chala ja', english: 'go' },
  choice: { dot: '🟡', hinglish: 'teri marzi', english: 'your call' },
  skip: { dot: '🟢', hinglish: 'skip kar sakta hai', english: 'can skip' },
};

export const MARK_LABEL: Record<BotMark | 'holiday', { emoji: string; hinglish: string; english: string; code: string }> = {
  attended: { emoji: '✅', hinglish: 'Gaya', english: 'Went', code: 'a' },
  missed: { emoji: '❌', hinglish: 'Bunk', english: 'Bunked', code: 'm' },
  cancelled: { emoji: '🚫', hinglish: 'No class', english: 'No class', code: 'c' },
  excused: { emoji: '✚', hinglish: 'Leave', english: 'Leave', code: 'e' },
  holiday: { emoji: '🏖️', hinglish: 'Chhutti thi', english: 'Holiday', code: 'h' },
};
const BY_CODE = Object.fromEntries(Object.entries(MARK_LABEL).map(([k, v]) => [v.code, k])) as Record<string, BotMark | 'holiday'>;

/** "Aaj" for today, "Kal" for tomorrow, otherwise nothing (the date says it). */
function whenWord(date: string, today: string | undefined): 'today' | 'tomorrow' | 'other' {
  if (!today || date === today) return 'today';
  return date === addDaysIso(today, 1) ? 'tomorrow' : 'other';
}

const toMins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const toClock = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

/** The earliest the plan goes out when it follows the first class: never before 5 AM. */
const EARLIEST = '05:00';

/**
 * When a day's plan is due, as a date and time. "night" is the evening before; "before" is
 * `beforeMins` ahead of the day's first class still to mark (falling back to the morning time).
 */
export function planDue(day: BotDay, prefs: BotPrefs): { date: string; time: string } {
  const at = prefs.planAt ?? 'morning';
  if (at === 'night') return { date: addDaysIso(day.date, -1), time: prefs.night ?? '21:30' };
  if (at === 'before') {
    const first = day.classes.filter((c) => !c.mark).map((c) => c.start).sort()[0];
    if (first) return { date: day.date, time: toClock(Math.max(toMins(EARLIEST), toMins(first) - (prefs.beforeMins ?? 60))) };
  }
  return { date: day.date, time: prefs.morning };
}

/** The three choices, worded for a button or a settings row. */
export function planAtLabel(at: PlanAt, prefs: BotPrefs, lang: BotLang): string {
  const en = lang === 'english';
  const mins = prefs.beforeMins ?? 60;
  const ahead = mins % 60 === 0 ? (en ? `${mins / 60} hour${mins > 60 ? 's' : ''}` : `${mins / 60} ghanta`) : en ? `${mins} min` : `${mins} min`;
  if (at === 'night') return en ? `🌙 Night before, ${clock12(prefs.night ?? '21:30')}` : `🌙 Raat ko ${clock12(prefs.night ?? '21:30')}, kal ka plan`;
  if (at === 'before') return en ? `⏰ ${ahead} before my first class` : `⏰ Pehli class se ${ahead} pehle`;
  return en ? `☀️ Morning, ${clock12(prefs.morning)}` : `☀️ Subah ${clock12(prefs.morning)}`;
}

/** Bunty's question: when should the plan arrive? One button per choice, the current one marked. */
export function planAtQuestion(prefs: BotPrefs, lang: BotLang): { html: string; buttons: BotButton[][] } {
  const en = lang === 'english';
  const cur = prefs.planAt ?? 'morning';
  return {
    html: en
      ? '⏰ <b>When should I send your day’s plan?</b>\nWhich classes to attend and which you can skip. Pick one; change it any time with /time.'
      : '⏰ <b>Roz ka plan kab bheju?</b>\nKaunsi class jaani hai, kaunsi skip ho sakti hai. Ek chun le; baad mein /time se badal sakta hai.',
    buttons: (['night', 'morning', 'before'] as const).map((at) => [{ text: `${at === cur ? '✓ ' : ''}${planAtLabel(at, prefs, lang)}`, data: `t|${at}` }]),
  };
}

/** The morning plan. `today` (the student's date) lets a preview of another day say "Kal" or the date. */
export function morningMessage(day: BotDay, feed: BotFeed, today?: string): BotMessage | null {
  const en = feed.lang === 'english';
  const open = day.classes.filter((c) => !c.mark);
  if (!open.length && !day.notes?.length) return null;
  const lines: string[] = [];
  const w = whenWord(day.date, today);
  const title = en ? { today: 'Today', tomorrow: 'Tomorrow', other: 'Plan' }[w] : { today: 'Aaj ka plan', tomorrow: 'Kal ka plan', other: 'Plan' }[w];
  lines.push(`☀️ <b>${title}</b> · ${shortDate(day.date)}`);
  if (open.length) {
    lines.push('');
    for (const c of open) {
      const call = CALL[c.call];
      lines.push(`${call.dot} ${clock12(c.start)}  <b>${esc(c.name)}</b>${c.important ? ' ⭐' : ''} · ${en ? call.english : call.hinglish}`);
    }
    const must = open.filter((c) => c.call === 'must').length;
    const skip = open.filter((c) => c.call === 'skip').length;
    lines.push('');
    lines.push(
      en
        ? `${must ? `${must} must-go` : 'Nothing must-go'}${skip ? ` · ${skip} you can skip` : ''}.`
        : `${must ? `${must} zaroori` : 'Koi zaroori nahi'}${skip ? ` · ${skip} skip kar sakta hai` : ''}.`,
    );
  }
  for (const n of day.notes ?? []) lines.push(`⚡ ${esc(n)}`);
  if (feed.summary) lines.push(`<i>${esc(feed.summary)}</i>`);
  return {
    key: `morning@${day.date}`,
    html: lines.join('\n'),
    ...(open.length ? { buttons: [[{ text: en ? '📝 Mark classes' : '📝 Classes mark kar', data: encodeList(day.date, true) }]] } : {}),
  };
}

export function tripMessage(trip: BotTrip, today: string, lang: BotLang): BotMessage {
  const en = lang === 'english';
  const days = Math.round((Date.parse(`${trip.from}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  const when = days <= 0 ? (en ? 'today' : 'aaj') : days === 1 ? (en ? 'tomorrow' : 'kal') : en ? `in ${days} days` : `${days} din mein`;
  return {
    key: `trip@${trip.id}@${trip.from}`,
    html: en
      ? `🎫 <b>Trip ${when}: ${shortDate(trip.from)}</b>\n${esc(trip.name)}, ${shortDate(trip.from)} – ${shortDate(trip.to)}.\nNot booked yet? Book your tickets now.`
      : `🎫 <b>Trip ${when}: ${shortDate(trip.from)}</b>\n${esc(trip.name)}, ${shortDate(trip.from)} – ${shortDate(trip.to)}.\nTicket book nahi kiya? Abhi kar le.`,
  };
}

/** Short "Gaya" / "Bunk" text for a mark. */
function markText(m: BotMark | 'holiday', en: boolean): string {
  return `${MARK_LABEL[m].emoji} ${en ? MARK_LABEL[m].english : MARK_LABEL[m].hinglish}`;
}

type Chosen = Readonly<Record<string, BotMark | 'holiday'>>;

/** What a class shows as picked: its own tap, or "No class" when the whole day was a holiday. */
function picked(day: BotDay, key: string, chosen: Chosen): BotMark | undefined {
  if (chosen[`day@${day.date}`] === 'holiday') return 'cancelled';
  const p = chosen[key];
  return p === 'holiday' ? undefined : p;
}

/**
 * Marking is three taps, one question at a time (founder, 2026-12-20):
 * 1. the class list ("Kaun si class mark karni hai?"),
 * 2. what happened to that class (went / bunked / no class / leave),
 * 3. "Analysis update ho gaya".
 * Every step edits the same message, so the chat stays one tidy card.
 */
export function markListMessage(day: BotDay, lang: BotLang, chosen: Chosen = {}, today?: string): BotMessage | null {
  const open = day.classes.filter((c) => !c.mark);
  if (!open.length) return null;
  const en = lang === 'english';
  const w = whenWord(day.date, today);
  const title = en ? { today: 'Today’s classes', tomorrow: 'Tomorrow’s classes', other: 'Classes' }[w] : { today: 'Aaj ki classes', tomorrow: 'Kal ki classes', other: 'Classes' }[w];
  const left = open.filter((c) => !picked(day, c.key, chosen)).length;
  const ask = left
    ? en ? 'Which class do you want to mark?' : 'Kaun si class mark karni hai?'
    : en ? 'All marked ✅ Tap one to change it.' : 'Sab mark ho gaya ✅ Badalna ho to class pe tap kar.';
  return {
    key: `mark@${day.date}`,
    markDate: day.date,
    html: `📝 <b>${title}</b> · ${shortDate(day.date)}\n${ask}`,
    buttons: markKeyboard(day, lang, chosen),
  };
}

/** The evening reminder is step 1 of marking. */
export const eveningMessage = markListMessage;

/** Step 1's buttons: one per class (with what was picked), then the whole-day shortcuts. */
export function markKeyboard(day: BotDay, lang: BotLang, chosen: Chosen = {}): BotButton[][] {
  const en = lang === 'english';
  const rows: BotButton[][] = day.classes
    .filter((c) => !c.mark)
    .map((c) => {
      const p = picked(day, c.key, chosen);
      return [{ text: `${p ? MARK_LABEL[p].emoji : '▫️'} ${c.name} · ${clock12(c.start)}${p ? ` → ${en ? MARK_LABEL[p].english : MARK_LABEL[p].hinglish}` : ''}`, data: encodeSelect(c.key) }];
    });
  rows.push([
    { text: `✅ ${en ? 'Went to all' : 'Sab gaya'}`, data: encodeDay(day.date, 'attended') },
    { text: `🏖️ ${en ? 'Holiday' : 'Chhutti thi'}`, data: encodeDay(day.date, 'holiday') },
  ]);
  return rows;
}

/** Step 2: one class, four answers, and a way back. */
export function markClassMessage(day: BotDay, key: string, lang: BotLang): { html: string; buttons: BotButton[][] } | null {
  const c = day.classes.find((x) => x.key === key);
  if (!c) return null;
  const en = lang === 'english';
  const opt = (m: BotMark, hinglish: string, english: string): BotButton => ({ text: `${MARK_LABEL[m].emoji} ${en ? english : hinglish}`, data: encodeMark(c.key, m) });
  return {
    html: `📝 <b>${esc(c.name)}</b> · ${clock12(c.start)} · ${shortDate(day.date)}\n${en ? 'What happened?' : 'Kya hua?'}`,
    buttons: [
      [opt('attended', 'Attend ki', 'Attended'), opt('missed', 'Bunk / skip ki', 'Bunked / skipped')],
      [opt('cancelled', 'Class nahi hui', 'No class'), opt('excused', 'Leave thi', 'On leave')],
      [{ text: en ? '‹ Back' : '‹ Wapas', data: encodeList(day.date) }],
    ],
  };
}

/** Step 3: "Analysis update ho gaya", what was noted, and the classes still left. */
export function markDoneMessage(day: BotDay, lang: BotLang, chosen: Chosen, noted: string, later = false): { html: string; buttons: BotButton[][] } {
  const en = lang === 'english';
  const left = day.classes.filter((c) => !c.mark && !picked(day, c.key, chosen)).length;
  const html = [
    `✅ <b>${en ? 'Analysis updated' : 'Analysis update ho gaya'}</b>`,
    noted,
    later
      ? en ? '<i>It counts on that day.</i>' : '<i>Us din count hoga.</i>'
      : en ? '<i>Open KYA KARU to see your new numbers.</i>' : '<i>KYA KARU khol, naye numbers dikh jayenge.</i>',
  ].join('\n');
  const buttons: BotButton[][] = [
    [
      left
        ? { text: en ? `📝 Mark the rest (${left})` : `📝 Baaki ${left} class${left > 1 ? 'es' : ''} mark kar`, data: encodeList(day.date) }
        : { text: en ? '✏️ Change something' : '✏️ Kuch badalna hai?', data: encodeList(day.date) },
    ],
  ];
  return { html, buttons };
}

/**
 * After an important class is bunked: Bunty's follow-up (founder, 2026-12-20). Sent a few seconds after
 * "Analysis update ho gaya", only for classes Bunty had called must-go or starred. The app does the maths
 * when it opens; this only points the student there.
 */
export function bunkWarning(day: BotDay, key: string, lang: BotLang): string | null {
  const c = day.classes.find((x) => x.key === key);
  if (!c || (c.call !== 'must' && !c.important)) return null;
  const en = lang === 'english';
  return en
    ? `⚠️ <b>Heads up: your plan has a problem</b>\n<b>${esc(c.name)}</b> was a 🔴 must-go and you bunked it. I've updated your analysis: some classes you could skip may now be must-go.\nOpen KYA KARU to see the new plan.`
    : `⚠️ <b>Dhyan de: teri routine mein problem aa gayi</b>\n<b>${esc(c.name)}</b> 🔴 zaroori thi aur tune bunk kar di. Analysis update kar diya: jo classes skip ho sakti thi, unmein se kuch ab zaroori ho sakti hain.\nKYA KARU khol ke naya plan dekh le.`;
}

/** The line step 3 shows for one class or a whole day. */
export function notedLine(day: BotDay, lang: BotLang, what: { key: string; mark: BotMark } | { mark: BotMark | 'holiday' }): string {
  const en = lang === 'english';
  if ('key' in what) {
    const c = day.classes.find((x) => x.key === what.key);
    return `${c ? `<b>${esc(c.name)}</b> · ${clock12(c.start)}` : en ? 'Class' : 'Class'} → ${markText(what.mark, en)}`;
  }
  if (what.mark === 'holiday') return en ? `🏖️ ${shortDate(day.date)}: holiday, no class counts.` : `🏖️ ${shortDate(day.date)}: chhutti, koi class count nahi hogi.`;
  return en ? `All classes on ${shortDate(day.date)} → ${markText(what.mark, en)}` : `${shortDate(day.date)} ki saari classes → ${markText(what.mark, en)}`;
}

// ---------------------------------------------------------------- button data

export function encodeMark(key: string, mark: BotMark): string {
  return `m|${MARK_LABEL[mark].code}|${key}`.slice(0, 64);
}

export function encodeDay(date: string, mark: BotMark | 'holiday'): string {
  return `d|${MARK_LABEL[mark].code}|${date}`;
}

/** Step 1 → 2: pick a class. */
export function encodeSelect(key: string): string {
  return `s|${key}`.slice(0, 64);
}

/** Back to step 1. `fresh` sends a new list message (from the morning plan) instead of editing. */
export function encodeList(date: string, fresh = false): string {
  return `${fresh ? 'L' : 'l'}|${date}`;
}

export type Decoded =
  | { readonly kind: 'mark'; readonly key: string; readonly mark: BotMark }
  | { readonly kind: 'day'; readonly date: string; readonly mark: BotMark | 'holiday' }
  | { readonly kind: 'select'; readonly key: string }
  | { readonly kind: 'list'; readonly date: string; readonly fresh: boolean }
  | { readonly kind: 'plan-at'; readonly planAt: PlanAt }
  | { readonly kind: 'noop' };

export function decodeButton(data: string): Decoded | null {
  if (data === 'noop') return { kind: 'noop' };
  const when = /^t\|(night|morning|before)$/.exec(data);
  if (when) return { kind: 'plan-at', planAt: when[1] as PlanAt };
  const select = /^s\|(\d{4}-\d{2}-\d{2}\|.+)$/.exec(data);
  if (select) return { kind: 'select', key: select[1]! };
  const list = /^([lL])\|(\d{4}-\d{2}-\d{2})$/.exec(data);
  if (list) return { kind: 'list', date: list[2]!, fresh: list[1] === 'L' };
  const [kind, code, ...rest] = data.split('|');
  const mark = BY_CODE[code ?? ''];
  const target = rest.join('|');
  if (!mark || !target) return null;
  if (kind === 'm' && mark !== 'holiday' && /^\d{4}-\d{2}-\d{2}\|/.test(target)) return { kind: 'mark', key: target, mark };
  if (kind === 'd' && /^\d{4}-\d{2}-\d{2}$/.test(target)) return { kind: 'day', date: target, mark };
  return null;
}

/** "/routine": which classes, when, for a day or the next one with classes. Works in chill mode too (ADR 0061). */
export function routineMessage(feed: BotFeed, date: string, today: string): string {
  const en = feed.lang === 'english';
  const day = feed.days.find((d) => d.date === date);
  const next = day?.classes.length ? day : feed.days.find((d) => d.date > date && d.classes.length);
  const lines: string[] = [];
  if (!day?.classes.length) {
    const notes = day?.notes?.map(esc) ?? [];
    lines.push(...(notes.length ? notes : [en ? `😴 No classes ${date === today ? 'today' : shortDate(date)}.` : `😴 ${date === today ? 'Aaj' : shortDate(date)} koi class nahi.`]));
  }
  if (next) lines.push(`${lines.length ? '\n' : ''}🗓️ <b>${next.date === today ? (en ? 'Today' : 'Aaj') : shortDate(next.date)}</b>`, ...next.classes.map((c) => `${clock12(c.start)} · ${esc(c.name)}`));
  return lines.join('\n');
}

// ---------------------------------------------------------------- what's due

const LATE_MORNING = '12:00';

/**
 * Every message due at `now` that hasn't been sent. Morning messages are skipped once it's past
 * noon (a late "today's plan" helps nobody); evening ones until midnight.
 */
export function dueBotMessages(feed: BotFeed, prefs: BotPrefs, now: { date: string; time: string }, sent: ReadonlySet<string>): BotMessage[] {
  const out: BotMessage[] = [];
  const day = feed.days.find((d) => d.date === now.date);
  // The plan: today's, or tomorrow's when it goes out the night before. Sent once per day.
  if (prefs.morningOn) {
    for (const d of feed.days) {
      if (d.away || (d.date !== now.date && d.date !== addDaysIso(now.date, 1))) continue;
      const due = planDue(d, prefs);
      // Missed last night's send (the bot was off)? Send today's plan this morning instead.
      const missedNight = prefs.planAt === 'night' && d.date === now.date && now.time >= EARLIEST && now.time < LATE_MORNING;
      if (!missedNight && (due.date !== now.date || now.time < due.time)) continue;
      // Too late to help: past noon for a morning plan, past the first class for "before", past midnight for "night".
      if ((prefs.planAt ?? 'morning') === 'morning' && now.time >= LATE_MORNING) continue;
      if (missedNight && d.classes.every((c) => c.mark || c.start <= now.time)) continue;
      if (prefs.planAt === 'before' && d.classes.every((c) => c.mark || c.start <= now.time)) continue;
      const m = morningMessage(d, feed, now.date);
      if (m && !sent.has(m.key)) out.push(m);
    }
  }
  if (day && !day.away) {
    if (prefs.eveningOn && now.time >= prefs.evening) {
      const m = eveningMessage(day, feed.lang);
      if (m && !sent.has(m.key)) out.push(m);
    }
  }
  // The plan only reaches as far as the app last sent (7 days). A day before it runs out, ask once
  // for the app to be opened; the connection itself never expires.
  const last = feed.until ?? feed.days.at(-1)?.date;
  if (last && !feed.quiet && now.date >= addDaysIso(last, -1) && now.time >= prefs.morning) {
    const key = `refresh@${last}`;
    if (!sent.has(key)) {
      const en = feed.lang === 'english';
      out.push({
        key,
        html: en
          ? `📲 <b>Open KYA KARU once</b>\nI only have your plan till ${shortDate(last)}. Open the app for a second and I’ll get the next 7 days. You stay connected.`
          : `📲 <b>KYA KARU ek baar khol de</b>\nMere paas sirf ${shortDate(last)} tak ka plan hai. App ek second khol, agle 7 din ka plan aa jayega. Connection chalu rahega.`,
      });
    }
  }
  if (prefs.tripOn && now.time >= prefs.morning) {
    for (const t of feed.trips) {
      if (t.from < now.date) continue;
      const remindOn = addDaysIso(t.from, -prefs.tripDays);
      if (now.date < remindOn) continue;
      const m = tripMessage(t, now.date, feed.lang);
      if (!sent.has(m.key)) out.push(m);
    }
  }
  return out;
}

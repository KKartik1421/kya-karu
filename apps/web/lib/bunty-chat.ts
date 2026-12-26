/**
 * Bunty's chat replies (ADR 0027). `understand` (core) works out what the
 * student meant; this file does it on their data and says it back, in
 * Hinglish or English, with a few ways of saying each thing so Bunty doesn't
 * sound like a recording. Every number comes from core.
 */
import {
  bestDaysOff,
  planDay,
  recommendDay,
  resolveMarks,
  resolvePlan,
  sessionKey,
  summarise,
  understand,
  isPastTense,
  type AskTopic,
  type CalendarKind,
  type Choice,
  type DayClass,
  type Intent,
  type MarkStatus,
} from '@kyakaru/core/attendance';
import { BOOKING_RULES, WEEKDAY_NAMES, addDays, bookingPlan, classifyDay, to12h, travelDay, weekdayOf, type IsoDate } from '@kyakaru/core/calendar';
import { buntyPrefs, buntySays, type Tone } from './bunty';
import { buildModel, countsInOverall, dutyOn, isChill, overallTarget, planningInputs, subjectTarget, type AttendanceModel } from './model';
import type { AiReply, ChatFacts } from './chat-ai/schema';
import { examPrediction, nextExamKind } from './exams';
import { impactOf } from './trip-impact';
import { addDuty, comebackPlan, startAttending, startChill } from './time-away';
import { nextTripBooking, tripName } from './trips';
import { isActiveSlot, newId, type AppData, type BuntyLang, type StoredEntry, type TeacherLeave } from './store';

export interface ChatReply {
  readonly intent: Intent['kind'] | 'wellbeing' | 'off-topic' | 'ai';
  readonly tone: Tone;
  readonly text: string;
  /** Small tags under the message: "DBMS · No class". */
  readonly chips?: readonly string[];
  /** The chips are example phrases the student can tap to send. */
  readonly tapChips?: boolean;
  readonly link?: { readonly href: string; readonly label: string };
  /** The change to make; the chat applies it right away and offers Undo (ADR 0027). */
  readonly change?: (d: AppData) => AppData;
  /** Quick replies to show after this message. */
  readonly suggestions?: readonly string[];
}

type Rng = () => number;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: IsoDate) => `${WEEKDAY_NAMES[weekdayOf(d)]!.slice(0, 3)}, ${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const pct = (p: number | null) => (p === null ? '—' : `${Math.floor(p)}%`);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : /s$/.test(w) ? 'es' : 's'}`;

/** "aaj" / "kal" / a date, in the right language. */
function when(d: IsoDate, today: IsoDate, en: boolean): string {
  if (d === today) return en ? 'today' : 'aaj';
  if (d === addDays(today, -1)) return en ? 'yesterday' : 'kal';
  if (d === addDays(today, 1)) return en ? 'tomorrow' : 'kal';
  return short(d);
}

const HINGLISH_HINT = /[\u0900-\u097F]|\b(aaj|kal|nahi|nhi|hai|kya|kitne|gaya|gya|jaunga|jaun|chutti|bache|sab|hui|hua|mara|kiya|tha|thi|ko|se|tak|bhai|yaar)\b/i;
const ENGLISH_HINT = /\b(today|yesterday|tomorrow|how|what|should|went|missed|skipped|class|classes|can|my|is|the|was|were|didn't|didnt|holiday|exams?)\b/i;

/** Bunty answers in the language the student used; the setting decides when it's unclear. */
export function replyLanguage(text: string, setting: BuntyLang): BuntyLang {
  if (HINGLISH_HINT.test(text)) return 'hinglish';
  if (ENGLISH_HINT.test(text)) return 'english';
  return setting;
}

const MARK_NAME: Record<MarkStatus, { en: string; hi: string }> = {
  attended: { en: 'Went', hi: 'Gaya' },
  missed: { en: 'Bunked', hi: 'Bunk' },
  cancelled: { en: 'No class', hi: 'No class' },
  excused: { en: 'Leave', hi: 'Leave' },
};

/** The ways Bunty says each thing. `{n}` classes, `{d}` day. */
const SAY: Record<string, { hi: readonly string[]; en: readonly string[] }> = {
  cancelled: {
    hi: ['Done ✓ {d} ki {n} “No class” mark kar di. Free ka time, enjoy 😎', 'Ho gaya! {n} cancelled. Ye attendance mein count nahi hongi 👍', 'Noted boss ✓ {d} {n} nahi hui. Tera % same rahega.', 'Sir chhutti pe, tu masti pe 😄 {n} “No class” mark kar di.'],
    en: ['Done ✓ marked {n} as No class for {d}. Free time, enjoy 😎', 'Got it! {n} cancelled. They won’t count in your attendance 👍', 'Noted ✓ no class {d} for {n}. Your % stays the same.', 'Prof took a day off, so can you 😄 {n} marked No class.'],
  },
  attended: {
    hi: ['Shabaash! ✓ {d} ki {n} “Gaya” mark ki 💪', 'Ekdum topper wali feeling 😎 {n} attended mark kar di.', 'Done ✓ {n} gaya. Ye hui na baat!', 'Noted ✓ {n} attend. Bunks bachte ja rahe hain 🔥'],
    en: ['Nice! ✓ marked {n} as Went for {d} 💪', 'Topper energy 😎 {n} marked attended.', 'Done ✓ {n} attended. That’s the spirit!', 'Noted ✓ {n} went. Saving those bunks 🔥'],
  },
  missed: {
    hi: ['Theek hai ✓ {d} ke {n} bunk mark kiye. Hisaab barabar rakhna 😉', 'Noted ✓ {n} bunk. Koi baat nahi, main sambhal lunga.', 'Done ✓ {n} bunk mark. Agli baar dhyan se 😅', 'Ho gaya ✓ {n} bunk. Numbers neeche dekh le.'],
    en: ['Okay ✓ marked {n} as Bunked for {d}. Keep it balanced 😉', 'Noted ✓ {n} bunked. I’ve got your numbers.', 'Done ✓ {n} bunked. Careful next time 😅', 'Got it ✓ {n} bunked. Numbers below.'],
  },
  excused: {
    hi: ['Get well soon 🤒 ✓ {n} “Leave” mark kar di.', 'Aaram kar ✓ {d} ki {n} leave mark ki. Doctor ka note sambhal ke rakhna.', 'Noted ✓ {n} leave. Pehle health, phir attendance 💙'],
    en: ['Get well soon 🤒 ✓ marked {n} as Leave.', 'Rest up ✓ {n} on leave for {d}. Keep the medical note safe.', 'Noted ✓ {n} leave. Health first, attendance later 💙'],
  },
  mixed: {
    hi: ['Done ✓ {d} mark ho gaya:', 'Ho gaya ✓ {d} ka hisaab:', 'Noted ✓ {d}:'],
    en: ['Done ✓ {d} is marked:', 'Got it ✓ here’s {d}:', 'Noted ✓ {d}:'],
  },
  greeting: {
    hi: ['Haan bol bhai 🐓 Kya scene hai aaj?', 'Aaja! Bunty haazir hai. Attendance ki koi tension?', 'Namaste ji 🙏 Bol, kya mark karun ya kya batau?', 'Yo! 🐓 Aaj class jaana hai ya plan kuch aur hai?'],
    en: ['Hey! 🐓 What’s the plan today?', 'Bunty here. Any attendance worries?', 'Hi! Tell me what to mark or ask me anything about your classes.', 'Yo! 🐓 Going to class today, or plotting something?'],
  },
  thanks: {
    hi: ['Arre koi na 😎 Kuch aur?', 'Hamesha haazir 🐓', 'Mention not bhai. Bunks bacha ke rakh 😉', 'Chal theek hai, padhai bhi kar lena thodi 📚'],
    en: ['Anytime 😎 Anything else?', 'Always here 🐓', 'No problem. Save those bunks 😉', 'Sure thing. Study a little too 📚'],
  },
  unknown: {
    hi: ['Ye samjha nahi 😅 Aise bol ke dekh:', 'Hmm, ye mere bas ka nahi abhi. Ye try kar:', 'Sorry yaar, samajh nahi aaya. Aise bolega toh turant kar dunga:'],
    en: ['I didn’t get that 😅 Try saying:', 'Hmm, that’s beyond me for now. Try:', 'Sorry, I didn’t catch that. Say it like this and I’ll do it right away:'],
  },
};

function say(key: string, lang: BuntyLang, rng: Rng, vars: Record<string, string> = {}): string {
  const list = SAY[key]![lang === 'english' ? 'en' : 'hi'];
  const line = list[Math.floor(rng() * list.length)] ?? list[0]!;
  return line.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
}

export const EXAMPLES: Record<BuntyLang, readonly string[]> = {
  hinglish: ['aaj sir nahi aaye', 'sab classes gaya', 'pehli do nahi gaya, baaki gaya', 'sirf third class jaunga', '25 ko local holiday hai', 'kitne bunk bache?', 'kal jaun?', '25 se 28 ghar ja sakta hoon?', 'aaj DBMS ki jagah OS hua', 'OS ka syllabus khatam', 'Sharma sir 2 hafte chhutti pe hain', 'aaj ka routine kya hai?', '7 din seminar hai, HOD attendance denge', 'chill mode on', 'aaj se class start kar raha hoon'],
  english: ['no class today', 'went to all classes', 'missed the first two, attended the rest', "I'll only go to the third class", '25th is a local holiday', 'how many bunks left?', 'should I go tomorrow?', 'can I go home from 25th to 28th?', 'OS happened instead of DBMS today', 'OS syllabus is over', 'Sharma sir is on leave for 2 weeks', "what's my routine today?", 'seminar for 7 days, HOD will give attendance', 'chill mode on', "I'll start attending from today"],
};

const subjectName = (data: AppData, id: string) => {
  const s = data.subjects.find((x) => x.id === id);
  return s?.code || s?.name || 'Class';
};

function overallLine(data: AppData, today: IsoDate, en: boolean): string {
  const m = buildModel(data, today);
  if (!m.ready || isChill(data, today)) return '';
  const o = summarise(m.overall!);
  const bunks = summarise(m.planOverall!).safeSkips;
  return en ? `Overall now ${pct(o.percent)}, ${bunks} safe bunks.` : `Overall ab ${pct(o.percent)}, ${bunks} safe bunks.`;
}

/** Bunty's answer to one message. Pure: the caller applies `change` and keeps Undo. */
export function buntyReply(message: string, data: AppData, today: IsoDate, rng: Rng = Math.random, langOverride?: BuntyLang): ChatReply {
  const lang = langOverride ?? replyLanguage(message, buntyPrefs(data).lang);
  const en = lang === 'english';
  const model = buildModel(data, today);
  const intent = understand(message, { today, subjects: data.subjects.map((s) => ({ id: s.id, name: s.name, ...(s.code ? { code: s.code } : {}), ...(s.teacher ? { teacher: s.teacher } : {}) })) });
  const help = EXAMPLES[lang];

  // Stress or worse comes first, with real people to talk to. Free, offline, no AI.
  if (WELLBEING.test(message)) return wellbeingReply(lang, SELF_HARM.test(message));

  switch (intent.kind) {
    case 'greeting':
      return { intent: intent.kind, tone: 'ok', text: say('greeting', lang, rng), suggestions: help.slice(0, 3) };
    case 'thanks':
      return { intent: intent.kind, tone: 'cheer', text: say('thanks', lang, rng) };
    case 'help':
      return {
        intent: intent.kind,
        tone: 'ok',
        text: en ? 'Talk to me like a friend, by typing or with the 🎤. For example:' : 'Mujhse dost ki tarah baat kar, type karke ya 🎤 se. Jaise:',
        chips: help,
        tapChips: true,
      };
    case 'undo':
      return { intent: intent.kind, tone: 'ok', text: '' };
    case 'unknown':
      return { intent: intent.kind, tone: 'warn', text: say('unknown', lang, rng), suggestions: help.slice(0, 4) };
    case 'calendar':
      return calendarReply(intent, data, model, today, en);
    case 'chill':
      return chillReply(intent.sure, data, today, en);
  }

  if (!model.ready) {
    return {
      intent: intent.kind,
      tone: 'warn',
      text: en ? 'Set up your semester and timetable first, then I can do this.' : 'Pehle semester aur timetable set kar de, phir main ye kar dunga.',
      link: { href: '/attendance/setup', label: en ? 'Go to setup' : 'Setup kholo' },
    };
  }

  switch (intent.kind) {
    case 'mark':
      return markReply(intent, data, model, today, lang, rng);
    case 'plan':
      return planReply(intent, data, model, today, en);
    case 'ended':
      return endedReply(intent, data, today, en);
    case 'teacher-leave':
      return teacherLeaveReply(intent, data, model, today, en);
    case 'swap':
      return swapReply(intent, data, model, today, en);
    case 'duty':
      return dutyReply(intent, data, model, today, en);
    case 'start':
      return startReply(intent.date, data, model, today, en);
    case 'ask':
      if (intent.topic === 'routine') return routineReply(intent, data, model, today, en);
      if (isChill(data, today) && intent.topic !== 'exams' && intent.topic !== 'trip') return noNumbers(en);
      return askReply(intent.topic, intent, data, model, today, en, lang);
  }
}

function noClasses(model: AttendanceModel, date: IsoDate, today: IsoDate, en: boolean): string {
  const info = classifyDay(date, model.rules!, model.entries);
  const why = info.entry?.name ?? (info.status === 'outside-semester' ? (en ? 'outside the semester' : 'semester ke bahar') : info.status === 'weekly-off' ? (en ? 'weekly off' : 'chhutti ka din') : '');
  return en ? `No classes ${when(date, today, true)}${why ? ` (${why})` : ''}.` : `${when(date, today, false)} koi class nahi hai${why ? ` (${why})` : ''}.`;
}

function markReply(intent: Extract<Intent, { kind: 'mark' }>, data: AppData, model: AttendanceModel, today: IsoDate, lang: BuntyLang, rng: Rng): ChatReply {
  if (intent.to) return markRangeReply(intent as typeof intent & { to: IsoDate }, data, model, today, lang, rng);
  const en = lang === 'english';
  const day = model.sessions.filter((s) => s.date === intent.date);
  if (day.length === 0) return { intent: 'mark', tone: 'ok', text: noClasses(model, intent.date, today, en) };
  const resolved = resolveMarks(intent.parts, day);
  if (resolved.length === 0) {
    const list = [...new Set(day.map((s) => subjectName(data, s.subjectId)))].join(', ');
    return {
      intent: 'mark',
      tone: 'warn',
      text: en ? `That class isn’t on ${when(intent.date, today, true)}. Your classes that day: ${list}.` : `Wo class ${when(intent.date, today, false)} hai hi nahi. Us din ki classes: ${list}.`,
    };
  }
  if (intent.date > today && resolved.some((r) => r.status !== 'cancelled')) {
    return {
      intent: 'mark',
      tone: 'warn',
      text: en ? `${short(intent.date)} hasn’t happened yet, so I can’t mark it. Want to plan it instead? Say “tomorrow I’ll only go to …”.` : `${short(intent.date)} abhi aaya hi nahi, mark kaise karun 😄 Plan karna hai toh bol “kal sirf … jaunga”.`,
    };
  }
  const change = (d: AppData): AppData => {
    const marks = { ...d.marks };
    for (const r of resolved) marks[sessionKey(intent.date, r.slotId)] = r.status;
    return { ...d, marks };
  };
  const statuses = [...new Set(resolved.map((r) => r.status))];
  const n = en ? plural(resolved.length, 'class') : `${resolved.length} class${resolved.length === 1 ? '' : 'es'}`;
  const key = statuses.length === 1 ? statuses[0]! : 'mixed';
  const chips = countChips(
    resolved.map((r) => {
      const s = day.find((x) => x.slotId === r.slotId)!;
      return `${subjectName(data, s.subjectId)} · ${en ? MARK_NAME[r.status].en : MARK_NAME[r.status].hi}`;
    }),
  );
  const after = change(data);
  const afterModel = buildModel(after, today);
  // A subject that just went under the target gets a warning.
  const low = [...new Set(resolved.map((r) => day.find((x) => x.slotId === r.slotId)!.subjectId))].filter((id) => {
    const i = afterModel.inputs[id];
    const sub = data.subjects.find((s) => s.id === id);
    return i && !sub?.relaxed && !isChill(data, today) && !summarise(i).meetsMinimum;
  });
  const warn = low.length
    ? en
      ? ` ⚠ ${low.map((id) => `${subjectName(data, id)} is at ${pct(summarise(afterModel.inputs[id]!).percent)}`).join(', ')}, under your target.`
      : ` ⚠ ${low.map((id) => `${subjectName(data, id)} ${pct(summarise(afterModel.inputs[id]!).percent)} pe`).join(', ')}, target se neeche.`
    : '';
  return {
    intent: 'mark',
    tone: low.length ? 'warn' : key === 'attended' ? 'cheer' : 'ok',
    text: `${say(key, lang, rng, { n, d: when(intent.date, today, en) })} ${overallLine(after, today, en)}${warn}`.trim(),
    chips,
    change,
  };
}

/** "monday se wednesday nahi gaya": the same marks on every class day in the range, up to today. */
function markRangeReply(intent: Extract<Intent, { kind: 'mark' }> & { to: IsoDate }, data: AppData, model: AttendanceModel, today: IsoDate, lang: BuntyLang, rng: Rng): ChatReply {
  const en = lang === 'english';
  const onlyCancel = intent.parts.every((p) => p.status === 'cancelled');
  const last = onlyCancel || intent.to <= today ? intent.to : today;
  const marks: { date: IsoDate; slotId: string; subjectId: string; status: MarkStatus }[] = [];
  for (let d = intent.date; d <= last; d = addDays(d, 1)) {
    const day = model.sessions.filter((s) => s.date === d);
    for (const r of resolveMarks(intent.parts, day)) marks.push({ date: d, slotId: r.slotId, subjectId: day.find((s) => s.slotId === r.slotId)!.subjectId, status: r.status });
  }
  const span = `${short(intent.date)} – ${short(intent.to)}`;
  if (marks.length === 0) return { intent: 'mark', tone: 'ok', text: en ? `No classes to mark between ${span}.` : `${span} ke beech mark karne ko koi class nahi.` };
  const change = (d: AppData): AppData => {
    const next = { ...d.marks };
    for (const m of marks) next[sessionKey(m.date, m.slotId)] = m.status;
    return { ...d, marks: next };
  };
  const days = new Set(marks.map((m) => m.date)).size;
  const statuses = [...new Set(marks.map((m) => m.status))];
  const key = statuses.length === 1 ? statuses[0]! : 'mixed';
  const n = en ? `${plural(marks.length, 'class')} over ${days} day${days === 1 ? '' : 's'}` : `${days} din ki ${marks.length} classes`;
  const skipped = last < intent.to ? (en ? ` (Days after today are left for later.)` : ` (Aaj ke baad wale din baad mein.)`) : '';
  const after = change(data);
  const byDay = [...new Set(marks.map((m) => m.date))].map((d) => `${short(d)} · ${marks.filter((m) => m.date === d).length}`);
  return {
    intent: 'mark',
    tone: key === 'attended' ? 'cheer' : 'ok',
    text: `${say(key, lang, rng, { n, d: span })} ${overallLine(after, today, en)}${skipped}`.trim(),
    chips: byDay,
    change,
  };
}

function planReply(intent: Extract<Intent, { kind: 'plan' }>, data: AppData, model: AttendanceModel, today: IsoDate, en: boolean): ChatReply {
  const given = givenDay(data, model, intent.date, today, en);
  if (given) return { intent: 'plan', tone: 'cheer', text: given };
  const day = model.open.filter((s) => s.date === intent.date && !data.marks[sessionKey(s.date, s.slotId)]);
  if (day.length === 0) return { intent: 'plan', tone: 'ok', text: noClasses(model, intent.date, today, en) };
  const chosen = resolvePlan(intent.parts, intent.only, day);
  if (Object.keys(chosen).length === 0) {
    return { intent: 'plan', tone: 'warn', text: en ? 'I couldn’t find that class on that day.' : 'Us din wo class mili nahi.' };
  }
  const inputs = planningInputs(model, intent.date);
  const classes: DayClass[] = day.map((s) => ({ id: s.slotId, subjectId: s.subjectId, weight: s.weight, ...(data.important?.[sessionKey(s.date, s.slotId)] ? { important: true } : {}) }));
  const rec = recommendDay(inputs, classes, { reserve: data.semester?.reserve ?? 2 });
  const choices: Record<string, Choice> = { ...Object.fromEntries(rec.classes.map((c) => [c.classId, c.recommend])), ...chosen };
  const plan = planDay(inputs, classes, choices);
  const going = day.filter((s) => choices[s.slotId] === 'attend').map((s) => subjectName(data, s.subjectId));
  const skipping = day.filter((s) => choices[s.slotId] === 'skip').map((s) => subjectName(data, s.subjectId));
  const danger = plan.subjects.filter((s) => s.newlyInDanger).map((s) => subjectName(data, s.subjectId));
  // Already under the line before this plan: not "safe" either.
  const still = plan.subjects.filter((s) => s.inDanger && !s.newlyInDanger).map((s) => subjectName(data, s.subjectId));
  const stillText = still.length ? (en ? ` ${still.join(', ')} is still under your target.` : ` ${still.join(', ')} abhi bhi target se neeche hai.`) : '';
  const d = when(intent.date, today, en);
  const text = en
    ? `Plan for ${d} ✓ Going: ${going.join(', ') || 'nothing'}. Skipping: ${skipping.join(', ') || 'nothing'}.${danger.length ? ` ⚠ ${danger.join(', ')} goes under your target with this plan.` : still.length ? '' : ' Every subject stays safe 👍'}${stillText}`
    : `${d} ka plan ✓ Jaa raha: ${going.join(', ') || 'kuch nahi'}. Skip: ${skipping.join(', ') || 'kuch nahi'}.${danger.length ? ` ⚠ Is plan se ${danger.join(', ')} target se neeche jayega.` : still.length ? '' : ' Sab subjects safe rahenge 👍'}${stillText}`;
  return {
    intent: 'plan',
    tone: danger.length || still.length ? 'warn' : 'ok',
    text,
    change: (x) => ({ ...x, dayPlans: { ...x.dayPlans, [intent.date]: { ...x.dayPlans?.[intent.date], ...chosen } } }),
    link: { href: '/attendance', label: en ? 'See it on Today' : 'Today pe dekho' },
  };
}

const ENTRY_NAME: Record<CalendarKind, { en: string; hi: string }> = {
  holiday: { en: 'Holiday', hi: 'Chhutti' },
  'local-holiday': { en: 'Local holiday', hi: 'Local chhutti' },
  vacation: { en: 'Vacation', hi: 'Vacation' },
  'exam-period': { en: 'Exams', hi: 'Exams' },
};

/** "OS ka syllabus khatam" (ADR 0057): the subject's record becomes final. */
function endedReply(intent: Extract<Intent, { kind: 'ended' }>, data: AppData, today: IsoDate, en: boolean): ChatReply {
  const change = (d: AppData): AppData => ({ ...d, subjects: d.subjects.map((s) => (intent.subjectIds.includes(s.id) ? { ...s, endedOn: intent.date } : s)) });
  const after = buildModel(change(data), today > intent.date ? today : intent.date);
  const lines = intent.subjectIds.map((id) => {
    const s = data.subjects.find((x) => x.id === id)!;
    const i = after.inputs[id];
    const p = i ? summarise({ ...i, remaining: 0 }).percent : null;
    const target = subjectTarget(data, s);
    return { name: subjectName(data, id), p, a: i?.attended ?? 0, h: i?.held ?? 0, below: p !== null && target > 0 && p < target, target };
  });
  const below = lines.filter((l) => l.below);
  const list = lines.map((l) => `${l.name} ${pct(l.p)} (${l.a}/${l.h})`).join(', ');
  const warn = below.length
    ? en
      ? ` ⚠ ${below.map((l) => l.name).join(', ')} ends below your ${below[0]!.target}%, and that can't be fixed now.`
      : ` ⚠ ${below.map((l) => l.name).join(', ')} target ${below[0]!.target}% se neeche final hua, ab badal nahi sakta.`
    : '';
  return {
    intent: 'ended',
    tone: below.length ? 'warn' : 'cheer',
    text: en
      ? `🏁 Classes over from ${when(intent.date, today, true)}. Final: ${list}. I've stopped planning ${lines.length === 1 ? 'it' : 'them'}.${warn}`
      : `🏁 ${when(intent.date, today, false)} se classes khatam. Final: ${list}. Ab main ${lines.length === 1 ? 'isko' : 'inko'} plan nahi karunga.${warn}`,
    chips: lines.map((l) => `🔒 ${l.name} · ${pct(l.p)}`),
    change,
    link: { href: '/attendance/setup/subjects', label: en ? 'Open subjects' : 'Subjects kholo' },
  };
}

// ---------------------------------------------------------------------------
// Attendance given, chill mode, starting late, the routine (ADR 0061)
// ---------------------------------------------------------------------------

const spanText = (from: IsoDate, to: IsoDate) => (from === to ? short(from) : `${short(from)} – ${short(to)}`);

/** A day whose attendance is given: nothing to decide. */
function givenDay(data: AppData, model: AttendanceModel, date: IsoDate, today: IsoDate, en: boolean): string | null {
  const duty = dutyOn(data, date);
  if (!duty || duty.credit !== 'attended' || !model.sessions.some((s) => s.date === date)) return null;
  return en ? `${duty.name} ${when(date, today, true)}: attendance is given, no need to be in class 🎓` : `${when(date, today, false)} ${duty.name} hai, attendance mil rahi hai. Class ki tension nahi 🎓`;
}

function dutyReply(intent: Extract<Intent, { kind: 'duty' }>, data: AppData, model: AttendanceModel, today: IsoDate, en: boolean): ChatReply {
  const { from, to, name } = intent;
  const id = newId('duty');
  const change = (d: AppData) => addDuty(d, { id, name, from, to, credit: 'attended' }, today);
  const n = model.sessions.filter((s) => s.date >= from && s.date <= to && data.marks[sessionKey(s.date, s.slotId)] !== 'cancelled').length;
  const span = spanText(from, to);
  const ahead = to > today;
  return {
    intent: 'duty',
    tone: 'cheer',
    text: (en
      ? `🎓 ${name}, ${span}: ${n ? `${plural(n, 'class')} count as attended${ahead ? ', each on its day' : ''}` : 'no classes in those days'}. ${overallLine(change(data), today, true)}`
      : `🎓 ${name}, ${span}: ${n ? `${n} class${n === 1 ? '' : 'es'} attended ginegi${ahead ? ', apne apne din pe' : ''}` : 'un dino koi class nahi'}. ${overallLine(change(data), today, false)}`
    ).trim(),
    chips: [`🎓 ${name} · ${span}`],
    change,
    link: { href: '/attendance/setup/calendar#duty', label: en ? 'See or change' : 'Dekho ya badlo' },
  };
}

function chillReply(sure: boolean, data: AppData, today: IsoDate, en: boolean): ChatReply {
  const start = en ? "I'll start attending from today" : 'aaj se class start kar raha hoon';
  if (isChill(data, today)) {
    return { intent: 'chill', tone: 'ok', text: en ? 'Chill mode is already on 😴 Tell me the day you want to start.' : 'Chill mode pehle se on hai 😴 Jis din start karna ho, bol dena.', suggestions: [start] };
  }
  if (!sure) {
    return {
      intent: 'chill',
      tone: 'ok',
      text: en ? 'Fair 😄 Want me to stop counting? Turn on chill mode: no numbers, no nagging, just your routine when you ask.' : 'Samajh sakta hoon 😄 Hisaab band kar doon? Chill mode on kar: na numbers, na tokna, bas routine jab tu pooche.',
      chips: ['chill mode on'],
      tapChips: true,
    };
  }
  return {
    intent: 'chill',
    tone: 'cheer',
    text: en
      ? '😴 Chill mode on. No numbers, no nagging. Ask me your routine anytime. When you want to start, say “I’ll start attending from today” and I’ll plan your comeback.'
      : '😴 Chill mode on. Na numbers, na tokna. Routine jab chahe pooch le. Jab mann kare, bol “aaj se class start kar raha hoon”, main comeback plan bana dunga.',
    change: (d) => startChill(d, today),
    suggestions: [en ? "what's my routine today?" : 'aaj ka routine kya hai?', start],
  };
}

function noNumbers(en: boolean): ChatReply {
  return {
    intent: 'chill',
    tone: 'ok',
    text: en ? '😴 Chill mode is on, so I’m not counting. Say the word and I’ll work out everything from today.' : '😴 Chill mode on hai, isliye hisaab nahi rakh raha. Bol de, aaj se poora plan bana dunga.',
    chips: [en ? "I'll start attending from today" : 'aaj se class start kar raha hoon'],
    tapChips: true,
  };
}

/** "Aaj se start": what's gone, what's left, and how to get back. */
function startReply(date: IsoDate, data: AppData, model: AttendanceModel, today: IsoDate, en: boolean): ChatReply {
  const { semesterStart, lastTeachingDay } = model.rules!;
  if (today > lastTeachingDay || date > lastTeachingDay) {
    return { intent: 'start', tone: 'warn', text: en ? `Classes end on ${short(lastTeachingDay)}, so there’s nothing left to plan.` : `Classes ${short(lastTeachingDay)} ko khatam hain, plan karne ko kuch nahi bacha.` };
  }
  const change = (d: AppData) => startAttending(d, today, date);
  if (date > today) {
    return {
      intent: 'start',
      tone: 'cheer',
      text: en ? `🚀 Done, you start ${when(date, today, true)}. I’ll stay quiet till then and have your comeback plan ready that day.` : `🚀 Pakka, ${when(date, today, false)} se start. Tab tak main chup, us din comeback plan ready milega.`,
      change,
      link: { href: '/attendance', label: en ? 'Open Today' : 'Today kholo' },
    };
  }
  const after = change(data);
  const m = buildModel(after, today);
  const plan = comebackPlan(after, m, today)!;
  const o = plan.overall;
  const gone = after.comeback!.filled.length - (data.comeback?.filled.length ?? 0);
  const target = overallTarget(data);
  const head =
    date < semesterStart || (o.percent === null && !gone)
      ? en ? '🚀 Let’s go, a fresh start.' : '🚀 Chal, ekdum fresh start.'
      : gone
        ? en ? `🚀 Let’s go! Classes began ${short(semesterStart)}; ${plural(gone, 'unmarked class')} so far, counted as bunked.` : `🚀 Chal shuru! Classes ${short(semesterStart)} se chal rahi hain, ${gone} classes mark nahi thi, unhe bunk gina.`
        : en ? '🚀 Let’s go! Everything so far is already marked.' : '🚀 Chal shuru! Ab tak ka sab mark hai.';
  const left = en ? ` ${o.remaining} left till ${short(lastTeachingDay)}.` : ` ${o.remaining} baaki hain, ${short(lastTeachingDay)} tak.`;
  const road =
    o.status === 'safe'
      ? en ? ` You’re at ${pct(o.percent)}, fine for ${target}%.` : ` Abhi ${pct(o.percent)}, ${target}% ke liye theek hai.`
      : o.status === 'climbing'
        ? en ? ` Now ${pct(o.percent)}. Attend the next ${o.inARow} in a row and you’re back at ${target}% by ${short(o.backOn!)}.` : ` Abhi ${pct(o.percent)}. Agli ${o.inARow} lagatar attend kar, ${short(o.backOn!)} tak ${target}% pe wapas.`
        : en ? ` Now ${pct(o.percent)}. Honestly, ${target}% isn’t possible any more: attending everything gets you ${pct(o.best)}. Talk to your HOD now.` : ` Abhi ${pct(o.percent)}. Sach bolun toh ${target}% ab possible nahi: sab attend kiya toh bhi ${pct(o.best)}. HOD se abhi baat kar.`;
  return {
    intent: 'start',
    tone: o.status === 'out' ? 'warn' : 'cheer',
    text: head + left + road + (gone ? (en ? ' Went to some? Fix it in the plan.' : ' Kuch gaya tha? Plan mein theek kar de.') : ''),
    chips: plan.subjects.map((s) => `${subjectName(data, s.subjectId)} · ${s.status === 'safe' ? '✓' : s.status === 'out' ? `max ${pct(s.best)}` : en ? `next ${s.inARow}` : `agli ${s.inARow}`}`),
    change,
    link: { href: '/attendance#comeback', label: en ? 'Open comeback plan' : 'Comeback plan kholo' },
  };
}

/** "Aaj ka routine kya hai", "DBMS ki class kab hai", "week ka timetable". Works in chill mode too. */
function routineReply(intent: Extract<Intent, { kind: 'ask' }>, data: AppData, model: AttendanceModel, today: IsoDate, en: boolean): ChatReply {
  const link = { href: '/attendance/setup/timetable', label: en ? 'Full timetable' : 'Poora timetable' };
  const slots = data.slots.filter((s) => isActiveSlot(s, today));
  const order = [1, 2, 3, 4, 5, 6, 0] as const;
  if (intent.subjectIds?.length && !intent.date) {
    const lines = intent.subjectIds.map((id) => {
      const times = order.flatMap((w) => slots.filter((s) => s.subjectId === id && s.weekday === w).sort((a, b) => a.start.localeCompare(b.start)).map((s) => `${WEEKDAY_NAMES[w].slice(0, 3)} ${to12h(s.start)}`));
      return `${subjectName(data, id)}: ${times.join(', ') || (en ? 'not in your timetable' : 'timetable mein nahi hai')}`;
    });
    return { intent: 'ask', tone: 'ok', text: `🗓️ ${lines.join(' · ')}.`, link };
  }
  if (intent.week) {
    const chips = order.flatMap((w) => {
      const day = slots.filter((s) => s.weekday === w).sort((a, b) => a.start.localeCompare(b.start));
      return day.length ? [`${WEEKDAY_NAMES[w].slice(0, 3)}: ${day.map((s) => `${subjectName(data, s.subjectId)} ${to12h(s.start).replace(/ [AP]M/, '')}`).join(', ')}`] : [];
    });
    return { intent: 'ask', tone: 'ok', text: en ? '🗓️ Your week:' : '🗓️ Tera week:', chips, link };
  }
  const on = (d: IsoDate) => model.sessions.filter((s) => s.date === d && (!intent.subjectIds?.length || intent.subjectIds.includes(s.subjectId))).sort((a, b) => a.start.localeCompare(b.start));
  const date = intent.date ?? today;
  const day = on(date);
  const chipsOf = (list: typeof day) =>
    list.map((s) => {
      const room = data.slots.find((x) => x.id === s.slotId)?.room;
      return `${to12h(s.start)} · ${subjectName(data, s.subjectId)}${room ? ` · ${room}` : ''}`;
    });
  if (day.length) {
    return { intent: 'ask', tone: 'ok', text: en ? `🗓️ ${plural(day.length, 'class')} ${when(date, today, true)}:` : `🗓️ ${when(date, today, false)} ${day.length} class${day.length === 1 ? '' : 'es'}:`, chips: chipsOf(day), link };
  }
  const next = model.sessions.filter((s) => s.date > date).reduce<IsoDate | null>((m, s) => (!m || s.date < m ? s.date : m), null);
  return {
    intent: 'ask',
    tone: 'ok',
    text: `${noClasses(model, date, today, en)}${next ? (en ? ` Next: ${short(next)}.` : ` Agli: ${short(next)}.`) : ''}`,
    ...(next ? { chips: chipsOf(on(next)) } : {}),
    link,
  };
}

/** "Sharma sir 2 hafte chhutti pe hain" (ADR 0057): their classes drop out of those days. */
function teacherLeaveReply(intent: Extract<Intent, { kind: 'teacher-leave' }>, data: AppData, model: AttendanceModel, today: IsoDate, en: boolean): ChatReply {
  const teachers = [...new Set(intent.subjectIds.map((id) => data.subjects.find((s) => s.id === id)?.teacher).filter(Boolean))];
  const teacher = teachers.length === 1 ? teachers[0]! : undefined;
  const leave: TeacherLeave = { id: newId('tleave'), subjectIds: intent.subjectIds, from: intent.from, to: intent.to, ...(teacher ? { teacher } : {}) };
  const lost = model.sessions.filter((s) => s.date >= intent.from && s.date <= intent.to && intent.subjectIds.includes(s.subjectId)).length;
  const who = teacher ?? intent.subjectIds.map((id) => subjectName(data, id)).join(', ');
  const span = intent.from === intent.to ? short(intent.from) : `${short(intent.from)} – ${short(intent.to)}`;
  return {
    intent: 'teacher-leave',
    tone: 'cheer',
    text: en
      ? `👨‍🏫 ${who} on leave, ${span}. ${lost ? `${plural(lost, 'class')} won't count` : 'No classes of theirs in those days'}. Everything else stays.`
      : `👨‍🏫 ${who} chhutti pe, ${span}. ${lost ? `${lost} class${lost === 1 ? '' : 'es'} count nahi hongi` : 'Un dino unki koi class nahi'}. Baaki sab waisa hi.`,
    chips: intent.subjectIds.map((id) => `${subjectName(data, id)} · 👨‍🏫`),
    change: (d) => ({ ...d, teacherLeaves: [...(d.teacherLeaves ?? []), leave] }),
    link: { href: '/attendance/setup/calendar#teacher', label: en ? 'See or change' : 'Dekho ya badlo' },
  };
}

/** "aaj DBMS ki jagah OS hua" (ADR 0057): that slot counts for the other subject. */
function swapReply(intent: Extract<Intent, { kind: 'swap' }>, data: AppData, model: AttendanceModel, today: IsoDate, en: boolean): ChatReply {
  const slot = model.sessions.find((s) => s.date === intent.date && s.subjectId === intent.from);
  if (!slot) {
    return {
      intent: 'swap',
      tone: 'warn',
      text: en
        ? `There's no ${subjectName(data, intent.from)} class ${when(intent.date, today, true)} to swap.`
        : `${when(intent.date, today, false)} ${subjectName(data, intent.from)} ki class hai hi nahi, kya badlun?`,
    };
  }
  const key = sessionKey(slot.date, slot.slotId);
  const timetable = data.slots.find((x) => x.id === slot.slotId)?.subjectId ?? slot.subjectId;
  return {
    intent: 'swap',
    tone: 'cheer',
    text: en
      ? `🔁 Done: the ${slot.start} ${subjectName(data, intent.from)} class counts for ${subjectName(data, intent.to)}. Mark it as usual.`
      : `🔁 Ho gaya: ${slot.start} wali ${subjectName(data, intent.from)} class ab ${subjectName(data, intent.to)} mein ginegi. Mark waise hi kar.`,
    chips: [`${subjectName(data, intent.from)} → ${subjectName(data, intent.to)}`],
    change: (d) => {
      const swaps = { ...d.swaps };
      if (intent.to === timetable) delete swaps[key];
      else swaps[key] = intent.to;
      return { ...d, swaps };
    },
    link: { href: '/attendance', label: en ? 'Open today' : 'Aaj kholo' },
  };
}

function calendarReply(intent: Extract<Intent, { kind: 'calendar' }>, data: AppData, model: AttendanceModel, today: IsoDate, en: boolean): ChatReply {
  const name = ENTRY_NAME[intent.entry];
  const days = Math.round((Date.parse(intent.to) - Date.parse(intent.from)) / 86400000) + 1;
  if (days > 120) {
    return { intent: 'calendar', tone: 'warn', text: en ? 'That’s more than 4 months. Add it on the Holidays screen instead.' : 'Ye 4 mahine se zyada hai. Holidays screen pe daal de.' };
  }
  const entry: StoredEntry = {
    id: newId('entry'),
    from: intent.from,
    to: intent.to,
    kind: intent.entry === 'local-holiday' ? 'holiday' : intent.entry,
    name: en ? name.en : name.en,
    source: 'manual',
    ...(intent.entry === 'local-holiday' ? { local: true as const } : {}),
  };
  const classes = model.ready ? model.sessions.filter((s) => s.date >= intent.from && s.date <= intent.to).length : 0;
  const span = intent.from === intent.to ? short(intent.from) : `${short(intent.from)} – ${short(intent.to)}`;
  const outside = model.ready && (intent.to < model.rules!.semesterStart || intent.from > model.rules!.lastTeachingDay);
  const tail = outside
    ? en
      ? ' (That’s outside your semester, so it changes nothing yet.)'
      : ' (Ye semester ke bahar hai, abhi kuch nahi badlega.)'
    : classes
      ? en
        ? ` ${plural(classes, 'class')} that won’t count now.`
        : ` ${classes} class${classes === 1 ? '' : 'es'} ab count nahi hongi.`
      : '';
  const alreadyOff =
    model.ready && intent.from === intent.to && !outside && classes === 0
      ? classifyDay(intent.from, model.rules!, model.entries).entry?.name
      : undefined;
  const offNote = alreadyOff ? (en ? ` It’s already off for ${alreadyOff}, saved anyway.` : ` Us din waise bhi ${alreadyOff} ki chhutti hai, phir bhi save kar diya.`) : '';
  const local = intent.entry === 'local-holiday' ? (en ? ' I’ll ask about it again next year 📌' : ' Agle saal main phir puchhunga 📌') : '';
  return {
    intent: 'calendar',
    tone: 'cheer',
    text: en ? `📅 Added: ${name.en}, ${span}.${tail}${offNote}${local}` : `📅 Daal diya: ${name.hi}, ${span}.${tail}${offNote}${local}`,
    change: (d) => ({ ...d, entries: [...d.entries, entry] }),
    link: { href: '/attendance/setup/calendar', label: en ? 'Open calendar' : 'Calendar kholo' },
  };
}

function askReply(
  topic: Exclude<AskTopic, 'routine'>,
  intent: Extract<Intent, { kind: 'ask' }>,
  data: AppData,
  model: AttendanceModel,
  today: IsoDate,
  en: boolean,
  lang: BuntyLang,
): ChatReply {
  const reserve = data.semester?.reserve ?? 2;
  const counted = data.subjects.filter((s) => model.inputs[s.id]);
  const line = (id: string) => {
    const s = summarise(model.planInputs[id] ?? model.inputs[id]!);
    const now = summarise(model.inputs[id]!);
    const sub = data.subjects.find((x) => x.id === id);
    if (sub?.relaxed) return `${subjectName(data, id)} ${pct(now.percent)} 😎`;
    if (!now.meetsMinimum) return en ? `${subjectName(data, id)} ${pct(now.percent)} · go to the next ${now.classesToRecover ?? '—'}` : `${subjectName(data, id)} ${pct(now.percent)} · agli ${now.classesToRecover ?? '—'} ja`;
    return `${subjectName(data, id)} ${pct(now.percent)} · ${s.safeSkips} ${en ? 'bunks' : 'bunks'}`;
  };

  switch (topic) {
    case 'bunks': {
      const total = summarise(model.planOverall!).safeSkips;
      const strict = counted.filter((s) => !s.relaxed);
      const below = strict.filter((s) => !summarise(model.inputs[s.id]!).meetsMinimum);
      const tight = strict
        .filter((s) => !below.includes(s))
        .map((s) => ({ s, n: summarise(model.planInputs[s.id]!).safeSkips }))
        .sort((a, b) => a.n - b.n)
        .slice(0, 2);
      const face = total > 10 ? '😎' : total > 0 ? '🙂' : '😬';
      const tightText = tight.length ? tight.map((t) => `${subjectName(data, t.s.id)} (${t.n})`).join(', ') : '';
      const belowText = below.map((s) => `${subjectName(data, s.id)} ${pct(summarise(model.inputs[s.id]!).percent)}`).join(', ');
      return {
        intent: 'ask',
        tone: below.length ? 'warn' : total > reserve ? 'cheer' : 'warn',
        text: en
          ? `${total} safe bunks overall ${face}${tightText ? ` Tightest: ${tightText}.` : ''}${belowText ? ` ⚠ Under target: ${belowText}, go to those.` : ''}`
          : `Overall ${total} safe bunks bache ${face}${tightText ? ` Sabse tight: ${tightText}.` : ''}${belowText ? ` ⚠ Target se neeche: ${belowText}, wahan jaana hi hai.` : ''}`,
        chips: counted.map((s) => line(s.id)),
        link: { href: '/attendance/graph', label: en ? 'Semester graph' : 'Semester graph' },
      };
    }
    case 'percent': {
      const o = summarise(model.overall!);
      return {
        intent: 'ask',
        tone: o.meetsMinimum ? 'cheer' : 'warn',
        text: en ? `Overall ${pct(o.percent)} against your ${overallTarget(data)}% target.` : `Overall ${pct(o.percent)} hai, tera target ${overallTarget(data)}%.`,
        chips: counted.map((s) => line(s.id)),
      };
    }
    case 'subject': {
      const ids = intent.subjectIds ?? [];
      return { intent: 'ask', tone: 'ok', text: ids.map((id) => line(id)).join(' · '), link: { href: '/attendance/graph', label: en ? 'See its graph' : 'Graph dekho' } };
    }
    case 'danger': {
      const bad = counted.filter((s) => !s.relaxed && (() => {
        const sum = summarise(model.planInputs[s.id]!);
        return !summarise(model.inputs[s.id]!).meetsMinimum || sum.safeSkips < reserve;
      })());
      return bad.length
        ? { intent: 'ask', tone: 'warn', text: en ? `Watch these 👀` : `Inpe dhyan de 👀`, chips: bad.map((s) => line(s.id)) }
        : { intent: 'ask', tone: 'cheer', text: en ? 'Nothing in danger. Every subject is safe 😎' : 'Koi danger nahi. Sab subjects safe hain 😎' };
    }
    case 'go': {
      const date = intent.date ?? today;
      const given = givenDay(data, model, date, today, en);
      if (given) return { intent: 'ask', tone: 'cheer', text: given };
      const day = model.open.filter((s) => s.date === date && !data.marks[sessionKey(s.date, s.slotId)]);
      if (day.length === 0) return { intent: 'ask', tone: 'ok', text: noClasses(model, date, today, en) };
      const classes: DayClass[] = day.map((s) => ({ id: s.slotId, subjectId: s.subjectId, weight: s.weight, ...(data.important?.[sessionKey(s.date, s.slotId)] ? { important: true } : {}) }));
      const rec = recommendDay(planningInputs(model, date), classes, { reserve });
      const d = when(date, today, en);
      if (intent.subjectIds?.length) {
        const c = rec.classes.filter((x) => intent.subjectIds!.includes(x.subjectId));
        if (!c.length) return { intent: 'ask', tone: 'ok', text: en ? `That class isn’t on ${d}.` : `Wo class ${d} nahi hai.` };
        return { intent: 'ask', tone: c.some((x) => x.verdict === 'must-go') ? 'warn' : 'ok', text: c.map((x) => buntySays(subjectName(data, x.subjectId), x, lang)).join(' ') };
      }
      if (rec.wholeDayOff) {
        return { intent: 'ask', tone: 'cheer', text: en ? `Whole day off is safe ${d} 😎 Every class can be skipped.` : `${d} poora din off le sakta hai 😎 Saari classes skip-safe.` };
      }
      const go = rec.classes.filter((c) => c.recommend === 'attend').map((c) => subjectName(data, c.subjectId));
      const skip = rec.classes.filter((c) => c.recommend === 'skip').map((c) => subjectName(data, c.subjectId));
      const top = rec.classes.find((c) => c.verdict === 'must-go') ?? rec.classes.find((c) => c.verdict === 'your-call');
      return {
        intent: 'ask',
        tone: top?.verdict === 'must-go' ? 'warn' : 'ok',
        text:
          (en ? `${d}: go to ${go.join(', ') || 'nothing'}${skip.length ? `; you can skip ${skip.join(', ')}` : ''}.` : `${d}: ${go.join(', ') || 'kuch nahi'} ja${skip.length ? `; ${skip.join(', ')} skip kar sakta hai` : ''}.`) +
          (top ? ` ${buntySays(subjectName(data, top.subjectId), top, lang)}` : ''),
        link: { href: '/attendance', label: en ? 'Plan it on Today' : 'Today pe plan kar' },
      };
    }
    case 'leave': {
      const from = intent.date ?? today;
      const to = intent.to ?? from;
      const impact = impactOf(model, data, today, from, to, null);
      const red = impact.subjects.filter((s) => s.status === 'danger').map((s) => subjectName(data, s.subjectId));
      const head =
        impact.classes === 0
          ? en ? 'No classes in those dates. Go, enjoy! 🏠' : 'Un dino koi class nahi. Ja, enjoy kar! 🏠'
          : impact.verdict === 'go'
            ? en ? `Go home 🏠 You’d miss ${plural(impact.classes, 'class')} and every subject stays safe.` : `Ja, ghar ja 🏠 ${impact.classes} classes miss hongi, sab safe rahenge.`
            : impact.verdict === 'careful'
              ? en ? `You can go, carefully 🎒 ${plural(impact.classes, 'class')} missed; some subjects get tight.` : `Ja sakta hai, par sambhal ke 🎒 ${impact.classes} classes miss, kuch subjects tight ho jayenge.`
              : en ? `Risky 🚫 ${red.join(', ')} can’t reach your target after this.` : `Risky hai 🚫 ${red.join(', ')} iske baad target tak nahi pahunchega.`;
      return {
        intent: 'ask',
        tone: impact.verdict === 'risky' ? 'danger' : impact.verdict === 'careful' ? 'warn' : 'cheer',
        text: `${head} ${en ? 'Overall' : 'Overall'} ${pct(impact.overallBefore.percent)} → ${pct(impact.overallAfter.percent)}.`,
        link: { href: `/attendance/leave?from=${from}&to=${to}`, label: en ? 'Open leave analysis' : 'Leave analysis kholo' },
      };
    }
    case 'exams': {
      const kind = intent.exam ?? nextExamKind(data, today);
      const p = examPrediction(data, kind);
      const name = kind === 'mid' ? 'mid-sem' : 'end-sem';
      if (!p) {
        return {
          intent: 'ask',
          tone: 'ok',
          text: en
            ? `I don’t know your ${name} dates yet. Set them in Dates & target, roughly is fine, or add a senior’s date sheet and I’ll guess.`
            : `Abhi ${name} ki dates nahi pata. Dates & target mein daal de, rough bhi chalega, ya senior ki date sheet daal, main andaaza laga dunga.`,
          link: { href: '/attendance/setup/semester#exams', label: en ? 'Set exam dates' : 'Exam dates daal' },
        };
      }
      const official = p.confidence === 'official';
      const range = (w: { from: IsoDate; to: IsoDate }) => (w.from === w.to ? short(w.from) : `${short(w.from)}–${short(w.to)}`);
      return {
        intent: 'ask',
        tone: 'ok',
        text: en
          ? `${official ? 'Official' : 'Likely'} ${name}: first paper ${range(p.start)}, last paper ${range(p.end)}.${official ? '' : ' Only a prediction, colleges can change dates.'}`
          : `${name[0]!.toUpperCase()}${name.slice(1)} ${official ? '(official)' : '(andaaza)'}: pehla paper ${range(p.start)}, aakhri ${range(p.end)}.${official ? '' : ' Sirf andaaza hai, college badal sakta hai.'}`,
        link: { href: '/attendance/setup/semester#exams', label: en ? 'Exam dates' : 'Exam dates' },
      };
    }
    case 'trip': {
      // Trips live in Holidays & exams (ADR 0049); Bunty reads the next one and its booking.
      const next = nextTripBooking(data, today);
      if (!next) {
        return {
          intent: 'ask',
          tone: 'ok',
          text: en
            ? 'No trip home planned yet. Add it in Holidays & exams (there’s a “Home after exams” pick) and I’ll tell you when booking opens.'
            : 'Abhi koi trip plan nahi hai. Holidays & exams mein daal de (“Home after exams” bhi hai), main bata dunga booking kab khulegi.',
          link: { href: `/attendance/setup/calendar?add=leave&from=${addDays(today, 1)}&ret=1`, label: en ? 'Add a trip' : 'Trip daal' },
        };
      }
      const { trip, plan } = next;
      const opens = plan.status === 'open' ? (en ? 'booking is open now, book soon' : 'booking abhi khuli hai, jaldi kar') : en ? `booking opens ${short(plan.opensOn)} (in ${plan.daysUntil} days)` : `booking ${short(plan.opensOn)} ko khulegi (${plan.daysUntil} din mein)`;
      return {
        intent: 'ask',
        tone: plan.status === 'open' ? 'warn' : 'ok',
        text: en
          ? `${tripName(trip)}, ${short(plan.travel)}: ${opens}.${plan.tatkalOn ? ` Tatkal backup: ${short(plan.tatkalOn)}.` : ''}`
          : `${tripName(trip)}, ${short(plan.travel)}: ${opens}.${plan.tatkalOn ? ` Tatkal backup: ${short(plan.tatkalOn)}.` : ''}`,
        link: { href: `/attendance/leave?trip=${trip.id}`, label: en ? 'Leave analysis' : 'Leave analysis' },
      };
    }
    case 'days-off': {
      const monthEnd = (() => {
        const y = Number(today.slice(0, 4));
        const m = Number(today.slice(5, 7));
        return addDays(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`, -1);
      })();
      const planned = new Set(model.planned.map((s) => sessionKey(s.date, s.slotId)));
      const r = bestDaysOff(model.planInputs, model.open.filter((s) => !planned.has(sessionKey(s.date, s.slotId))), data.marks, { from: today, to: monthEnd }, today, { reserve });
      return {
        intent: 'ask',
        tone: r.dates.length ? 'cheer' : 'warn',
        text: r.dates.length
          ? en ? `This month you can take ${r.dates.length} day${r.dates.length === 1 ? '' : 's'} off and keep your emergency bunks:` : `Is mahine ${r.dates.length} din chhutti le sakta hai, emergency bunks bacha ke:`
          : en ? 'No whole day off this month without eating your emergency bunks.' : 'Is mahine emergency bunks bachaye bina poora din off nahi.',
        chips: r.dates.slice(0, 10).map(short),
        link: { href: '/attendance/leave', label: en ? 'Open leave analysis' : 'Leave analysis kholo' },
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Wellbeing (product principle: route health and mental health to real people)
// ---------------------------------------------------------------------------

const SELF_HARM = /suicid|kill myself|end my life|want to die|marna chahta|marna chahti|mar jaun|jeena nahi|khud ko nuksan|self.?harm|आत्महत्या|मरना चाहता|मरना चाहती/i;
const WELLBEING = new RegExp(
  SELF_HARM.source + '|depress|anxiety|anxious|panic|stressed|stress ho|bahut tension|tension ho rahi|tension hai|akela|lonely|ro raha|ro rahi|rona aa|dar lag|ghabrahat|udaas|sad hoon|not okay|not ok|feeling low|homesick|ghar ki yaad|डिप्रेशन|तनाव|टेंशन|अकेला|उदास|घबराहट',
  'i',
);

export const HELPLINE = { name: 'Tele-MANAS', number: '14416', alt: '1-800-891-4416' };

export function wellbeingReply(lang: BuntyLang, urgent: boolean): ChatReply {
  const en = lang === 'english';
  const call = `${HELPLINE.name} ${HELPLINE.number} (or ${HELPLINE.alt})`;
  const text = urgent
    ? en
      ? `I'm really glad you told me 💙 Please talk to someone right now: call ${call}, free and 24×7, or 112 if you're in danger. Tell a friend or your warden too, you don't have to handle this alone.`
      : `Achha kiya jo bataya 💙 Abhi kisi se baat kar: ${call} pe call kar, free hai aur 24×7. Khatra lage toh 112. Kisi dost ya warden ko bhi bata, akele mat jhel.`
    : en
      ? `That sounds heavy 💙 Attendance can wait. Talking helps: your college counsellor, a friend, or ${call}, free and 24×7. I'm here for the bunk maths whenever you're ready.`
      : `Lagta hai bahut kuch chal raha hai 💙 Attendance baad mein. Kisi se baat kar le: college counsellor, koi dost, ya ${call}, free aur 24×7. Bunk ka hisaab main sambhal lunga, tension mat le.`;
  return { intent: 'wellbeing', tone: urgent ? 'danger' : 'warn', text, link: { href: `tel:${HELPLINE.number}`, label: `Call ${HELPLINE.number}` } };
}

// ---------------------------------------------------------------------------
// The AI helper (ADR 0028): facts out, phrases back, run through our own code
// ---------------------------------------------------------------------------

/** What the AI may know: numbers and the timetable. No name, no college, no phone. */
export function chatFacts(data: AppData, today: IsoDate): ChatFacts {
  const model = buildModel(data, today);
  const name = (id: string) => subjectName(data, id);
  const target = overallTarget(data);
  const subjects = data.subjects.map((s) => {
    const i = model.inputs[s.id];
    if (!i) return { code: name(s.id), name: s.name, status: 'no classes yet' };
    const now = summarise(i);
    const plan = summarise(model.planInputs[s.id] ?? i);
    const parts = [`${pct(now.percent)} (${i.attended}/${i.held})`, `${plan.safeSkips} safe bunks`];
    if (!now.meetsMinimum) parts.push(`below target, attend next ${now.classesToRecover ?? '?'} to recover`);
    if (s.relaxed) parts.push('lenient professor');
    return { code: name(s.id), name: s.name, status: parts.join(', ') };
  });
  const days = [];
  // The past week and the next one, so "monday ko" can be either.
  for (let k = -7; k <= 7; k++) {
    const d = addDays(today, k);
    const classes = model.ready
      ? model.sessions
          .filter((s) => s.date === d)
          .sort((a, b) => a.start.localeCompare(b.start))
          .map((s, i) => {
            const mark = data.marks[sessionKey(d, s.slotId)];
            return `${i + 1}. ${s.start} ${name(s.subjectId)}${mark ? ` [${mark}]` : ''}`;
          })
          .join('; ')
      : '';
    const info = model.ready ? classifyDay(d, model.rules!, model.entries) : undefined;
    days.push({ date: d.split('-').reverse().join('/'), weekday: WEEKDAY_NAMES[weekdayOf(d)]!, classes: classes || (info?.entry?.name ? `no classes (${info.entry.name})` : 'no classes') });
  }
  const o = model.ready ? summarise(model.overall!) : null;
  const dmy = (d: IsoDate) => d.split('-').reverse().join('/');
  const now = weekdayOf(today);
  const dayNames = [1, 2, 3, 4, 5, 6, 0]
    .map((w) => `${WEEKDAY_NAMES[w]}: last ${dmy(addDays(today, -(((now - w + 7) % 7) || 7)))}, next ${dmy(addDays(today, ((w - now + 7) % 7) || 7))}`)
    .join(' · ');
  return {
    dayNames: `today ${dmy(today)} · yesterday ${dmy(addDays(today, -1))} · tomorrow ${dmy(addDays(today, 1))} · ${dayNames}`,
    today: today.split('-').reverse().join('/'),
    weekday: WEEKDAY_NAMES[weekdayOf(today)]!,
    rules: data.semester ? `college minimum ${data.semester.minPercent}%, own target ${target}%` : 'not set up yet',
    overall: o ? `${pct(o.percent)}, ${summarise(model.planOverall!).safeSkips} safe bunks` : 'not set up yet',
    subjects,
    days,
  };
}

/** Runs the AI's phrases through Bunty's own code, in order, as one change with one Undo. */
export function runAiReply(ai: AiReply, data: AppData, today: IsoDate, lang: BuntyLang, ownKey: boolean, rng: Rng = Math.random, message = ''): ChatReply {
  const en = lang === 'english';
  if (ai.kind === 'wellbeing') return wellbeingReply(lang, false);
  if (ai.kind === 'off-topic') {
    const mine = en ? "That's outside my job, I only do attendance and classes 🐓" : 'Ye mera area nahi, main sirf attendance aur classes dekhta hoon 🐓';
    if (ownKey && ai.reply) return { intent: 'off-topic', tone: 'ok', text: `${ai.reply} (${mine})` };
    // On KYA KARU's key Bunty sticks to attendance; the student's own key opens up any topic.
    const open = en
      ? 'Want to chat about something else? Add your own AI key and I’ll talk about anything, no daily limit.'
      : 'Kuch aur baat karni hai? Apni AI key daal de, phir kisi bhi topic pe baat karunga, koi daily limit nahi.';
    return { intent: 'off-topic', tone: 'ok', text: `${mine} ${open}` };
  }
  if (ai.kind === 'answer' || ai.phrases.length === 0) {
    return { intent: 'ai', tone: 'ok', text: ai.reply || say('unknown', lang, rng) };
  }
  let current = data;
  const changes: ((d: AppData) => AppData)[] = [];
  const texts: string[] = [];
  const chips: string[] = [];
  let tone: Tone = 'ok';
  let link: ChatReply['link'];
  const past = message ? isPastTense(message) : false;
  const subjects = data.subjects.map((s) => ({ id: s.id, name: s.name, ...(s.code ? { code: s.code } : {}), ...(s.teacher ? { teacher: s.teacher } : {}) }));
  for (const phrase of ai.phrases.slice(0, 7)) {
    // Safety net for the AI's dates: "monday ko sir nahi aaye the" is about the past, so a
    // future date must be last week's (the AI mixed up which Monday).
    const i = understand(phrase, { today, subjects });
    let fixed = phrase;
    if (past && i.kind === 'mark' && i.date > today) {
      const back = addDays(i.date, -7);
      if (back > today) continue;
      fixed = phrase.replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/, back.split('-').reverse().join('/'));
    }
    // The AI's phrases are English; Bunty answers in the student's language.
    const r = buntyReply(fixed, current, today, rng, lang);
    // Only things Bunty's code understands are acted on; the AI can't do anything else.
    if (r.intent === 'unknown' || r.intent === 'help' || r.intent === 'undo' || r.intent === 'greeting' || r.intent === 'thanks') continue;
    if (r.change) {
      changes.push(r.change);
      current = r.change(current);
    }
    texts.push(r.text);
    if (r.chips) chips.push(...r.chips);
    if (r.tone === 'danger' || (r.tone === 'warn' && tone !== 'danger')) tone = r.tone;
    link ??= r.link;
  }
  if (texts.length === 0) return { intent: 'ai', tone: 'warn', text: ai.reply || say('unknown', lang, rng), suggestions: EXAMPLES[lang].slice(0, 4) };
  return {
    intent: 'ai',
    tone,
    text: [ai.reply, ...texts].filter(Boolean).join(' '),
    ...(chips.length ? { chips: chips.slice(0, 14) } : {}),
    ...(link ? { link } : {}),
    ...(changes.length ? { change: (d: AppData) => changes.reduce((x, c) => c(x), d) } : {}),
  };
}

/** "MATHS · No class", "MATHS · No class" → "MATHS · No class ×2" (a subject twice in a day). */
export function countChips(list: readonly string[]): string[] {
  const counts = new Map<string, number>();
  for (const c of list) counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts].map(([c, n]) => (n > 1 ? `${c} ×${n}` : c));
}

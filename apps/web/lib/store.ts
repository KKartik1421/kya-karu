'use client';

/**
 * The student's Phase 1 data, stored on the device (ADR 0017).
 * Screens read with `useAppData()` and write with `updateData()`; nothing else
 * touches localStorage, so this can move to IndexedDB + sync later.
 */
import type { IntroAnswers } from '@kyakaru/core';
import { onAccountChange, scopedKey } from './account';
import { useSyncExternalStore } from 'react';
import type { CalendarEntry, ExamPaper, ExamSchedule, IsoDate, Period, RoughDate, SaturdayRule, TimetableSlot, TravelMode } from '@kyakaru/core/calendar';
import { DEFAULT_PERIODS, addDays } from '@kyakaru/core/calendar';
import type { TelegramLink } from './bot-feed';
import type { ExcusedPolicy, Marks, TargetSetting } from '@kyakaru/core/attendance';

export interface SemesterSettings {
  readonly name: string;
  readonly start: IsoDate;
  readonly lastTeachingDay: IsoDate;
  /** Whole percent, e.g. 75. */
  readonly minPercent: number;
  readonly saturdays: SaturdayRule;
  /** Skips kept back for emergencies (spec §4.5). */
  readonly reserve: number;
  readonly excused: ExcusedPolicy;
  /**
   * Set when the student only knows roughly when classes end ("2nd week of July").
   * `lastTeachingDay` is then the first day of that week (core `roughEndDate`).
   */
  readonly endGuess?: RoughDate;
  /** Which semester of the degree this is (1, 2, 3…), from setup. */
  readonly number?: number;
  /**
   * The student confirmed the last day is final (ADR 0050). The day after the semester is over
   * (last class day, or the last exam if later), it moves to My semesters and is locked.
   */
  readonly endFinal?: true;
}

/**
 * Who the student is, from the questions after login (ADR 0054). `answers` is keyed by guide id
 * (`sheru`, `bunty`, `gilli` …), then question id. Belongs to the account, like the rest.
 */
export interface StudentProfile {
  /** What Sheru and every guide call the student. */
  readonly name?: string;
  readonly answers?: Readonly<Record<string, IntroAnswers>>;
  /** When the student finished (or skipped) the questions. */
  readonly introDone?: string;
}

/** The student's degree, asked once and kept across semesters. */
export interface DegreeInfo {
  /** e.g. "B.Tech", "BCA", "B.Sc". */
  readonly name: string;
  /** Optional branch or major, e.g. "CSE". */
  readonly branch?: string;
  readonly totalSemesters: number;
}

export type SubjectType = 'theory' | 'lab' | 'tutorial';

export interface Subject {
  readonly id: string;
  readonly name: string;
  readonly code?: string;
  readonly type: SubjectType;
  readonly color: string;
  /** Overrides the semester minimum (e.g. labs need 80%). */
  readonly minPercent?: number;
  /** Who teaches it, so Bunty and the timetable can say "Sharma sir's class". */
  readonly teacher?: string;
  /** The student's own target for just this subject (%), instead of their overall target. */
  readonly target?: number;
  /** "Starting mid-semester": numbers from the college portal. */
  readonly baseline?: { readonly attended: number; readonly held: number; readonly asOf: IsoDate };
  /**
   * Lenient professor (ADR 0024, reworked by ADR 0057): a subject on its own. Never in the overall %,
   * planned only to the student's own aim for it (`relaxedTarget`).
   */
  readonly relaxed?: boolean;
  /** Old setting (ADR 0024), no longer used: lenient subjects are always kept out of the overall. */
  readonly relaxedInOverall?: boolean;
  /** Lenient subject only: how much of it the student wants to attend (%). 0 or unset: whenever they like, Bunty never nags. */
  readonly relaxedTarget?: number;
  /**
   * The syllabus is done (ADR 0057): the last day this subject had classes. Nothing after it counts,
   * and its % is final.
   */
  readonly endedOn?: IsoDate;
}

export interface ClassSlot extends TimetableSlot {
  readonly room?: string;
}

/** The kinds of exams a student sets in Dates & target (ADR 0050). Only mid and end feed Bunty's guess. */
export type ExamType = 'mid' | 'end' | 'lab' | 'other';

export interface StoredEntry extends CalendarEntry {
  readonly id: string;
  /** A local holiday the student added; next year Bunty asks about it again (spec §4.2b). */
  readonly local?: true;
  /** Dates given roughly ("2nd week of March, about 2 weeks"), ADR 0042: the week it starts in. */
  readonly roughStart?: { readonly month: string; readonly week: 1 | 2 | 3 | 4 | 'last' };
  /** Exams only (ADR 0049, 0050): mid-sem, end-sem, lab exams or other, as the student said. */
  readonly examKind?: ExamType;
  /** Exams only: the date sheet, one paper per subject. From/to are its first and last paper. */
  readonly papers?: readonly ExamPaper[];
  /** How many papers, when only a rough guess or a start–end range is known (ADR 0049). */
  readonly paperCount?: number;
}

/**
 * A teacher away for some days (ADR 0057): their subjects' classes don't happen and don't count,
 * like a holiday for just those subjects.
 */
export interface TeacherLeave {
  readonly id: string;
  readonly subjectIds: readonly string[];
  /** The teacher's name, when picked by teacher: "Sharma sir". */
  readonly teacher?: string;
  readonly from: IsoDate;
  readonly to: IsoDate;
}

/**
 * Days with attendance given (ADR 0061): a seminar, workshop, cultural program, sports, anything.
 * `before` is what each class was marked before its day was credited, so deleting puts it back.
 */
export interface DutyDays {
  readonly id: string;
  /** The reason, in the student's words: "Workshop", "Cultural program"… */
  readonly name: string;
  readonly from: IsoDate;
  readonly to: IsoDate;
  /** `attended`: the HOD gives attendance. `excused`: counted by the college's leave rule. */
  readonly credit: 'attended' | 'excused';
  readonly before?: Readonly<Record<string, Marks[string] | null>>;
}

/** One class outside the timetable: a single 2-hour DBMS class on a Saturday (ADR 0042). */
export interface ExtraClass {
  readonly id: string;
  readonly date: IsoDate;
  readonly subjectId: string;
  readonly start: string;
  readonly end: string;
  /** Attendance units; default 1. */
  readonly weight?: number;
  /** What it was, if the student says: "Workshop", "Seminar"… */
  readonly label?: string;
}

export interface AppData {
  readonly version: 1;
  readonly semester: SemesterSettings | null;
  /** Degree, branch and how many semesters it has (asked once, in Semester setup). */
  readonly degree?: DegreeInfo;
  readonly subjects: readonly Subject[];
  readonly periods: readonly Period[];
  readonly slots: readonly ClassSlot[];
  /** College and manual calendar entries. */
  readonly entries: readonly StoredEntry[];
  /** Built-in holidays switched on/off by the student, by `holidayId`. */
  readonly holidayOverrides: Readonly<Record<string, boolean>>;
  readonly marks: Marks;
  /** Classes flagged "test / viva / submission" by the student, by session key. Always a must-go. */
  readonly important?: Readonly<Record<string, true>>;
  /**
   * The student's own target (ADR 0021): the college minimum, minimum + 5, or a fixed %,
   * above or below the college minimum. Bunty plans against it. (Stored as `ideal` since the graph.)
   */
  readonly ideal?: IdealSetting;
  /** Name and answers from the questions after login (ADR 0054). */
  readonly profile?: StudentProfile;
  /** How Bunty behaves (ADR 0022). Default: active, Hinglish. */
  readonly bunty?: BuntyPrefs;
  /** Bunty on Telegram (ADR 0056): this account's bot connection and reminder times. */
  readonly telegram?: TelegramLink;
  /** Finished semesters, oldest first (ADR 0018). */
  readonly history: readonly PastSemester[];
  /** Trips the student has planned (spec §4.6): suggestions count these classes as bunked. */
  readonly leaves?: readonly PlannedLeave[];
  /** Day plans set by talking to Bunty ("sirf third class jaunga"), by date then slot. */
  /** Classes outside the timetable (ADR 0042). Their session key is `date|extra-<id>`. */
  readonly extraClasses?: readonly ExtraClass[];
  /** Teachers away for some days (ADR 0057). */
  readonly teacherLeaves?: readonly TeacherLeave[];
  /** Days with attendance given: seminar, workshop, cultural program, anything (ADR 0061). */
  readonly duties?: readonly DutyDays[];
  /** Chill mode (ADR 0061): not attending, no numbers, no nagging. `until`: starting on that day. */
  readonly chill?: { readonly since: IsoDate; readonly until?: IsoDate };
  /** The student started late (ADR 0061): the day, and the classes counted as bunked then. */
  readonly comeback?: { readonly from: IsoDate; readonly filled: readonly string[]; readonly hidden?: true };
  /**
   * Swapped classes (ADR 0057): by session key, the subject actually taught in that slot.
   * "DBMS ki jagah OS hua" → the slot counts for OS, and DBMS doesn't count that day.
   */
  readonly swaps?: Readonly<Record<string, string>>;
  /** What Bunty suggested for a class when it was marked, to show "followed / didn't follow" (ADR 0042). */
  readonly advice?: Readonly<Record<string, 'must-go' | 'your-call' | 'can-skip'>>;
  readonly dayPlans?: Readonly<Record<IsoDate, Readonly<Record<string, 'attend' | 'skip'>>>>;
  /** Exam schedules: seniors', the student's own past ones, and this semester's official ones (spec §4.9). */
  readonly exams?: readonly ExamSchedule[];
  /** How the student goes home, for booking reminders. */
  readonly travel?: TravelPrefs;
  /** Answers to "Is it a local holiday again this year?", by the ask's key (ADR 0030). */
  readonly localAsked?: Readonly<Record<string, 'yes' | 'no'>>;
  /** The last calendar file the student added to Google / Apple / Outlook (ADR 0031). */
  readonly calendarExport?: { readonly at: IsoDate; readonly fingerprint: string; readonly options: CalendarExportOptions };
  /** Evening and booking reminders (ADR 0033). Missing = defaults in lib/reminders. */
  readonly reminders?: Partial<ReminderPrefs>;
}

export interface ReminderPrefs {
  /** "Mark today's classes" if any are unmarked at `time`. */
  readonly evening: boolean;
  /** HH:MM, 24 h. */
  readonly time: string;
  /** The evening before booking opens for the trip home, and Tatkal morning. */
  readonly booking: boolean;
  /** Also show phone notifications (needs the browser's permission). */
  readonly notify: boolean;
}

/** What goes in the calendar file. Mirrors `ExportOptions` in lib/calendar-export. */
export interface CalendarExportOptions {
  readonly classes: boolean;
  readonly daysOff: boolean;
  readonly exams: boolean;
  readonly trips: boolean;
  readonly remindBefore: number | null;
  /** "Mark today's classes" at the evening reminder time on class days (ADR 0033). */
  readonly evening?: boolean;
}

export interface TravelPrefs {
  readonly mode: TravelMode;
  /** Home town, only shown back to the student. */
  readonly home?: string;
}

/** A saved leave, e.g. "Diwali at home", 20–24 Oct. */
export interface PlannedLeave {
  readonly id: string;
  readonly name: string;
  readonly from: IsoDate;
  readonly to: IsoDate;
  /** "Going home after the exams" (ADR 0049): the exam entry it follows; moves and goes with it. */
  readonly afterExam?: string;
}

/** Everything that belongs to one semester. */
export type BuntyMode = 'active' | 'asked' | 'off';
export type BuntyLang = 'hinglish' | 'english';
export interface BuntyPrefs {
  readonly mode: BuntyMode;
  readonly lang: BuntyLang;
}
export const DEFAULT_BUNTY: BuntyPrefs = { mode: 'active', lang: 'hinglish' };

export interface SemesterSnapshot {
  readonly semester: SemesterSettings;
  readonly subjects: readonly Subject[];
  readonly periods: readonly Period[];
  readonly slots: readonly ClassSlot[];
  readonly entries: readonly StoredEntry[];
  readonly holidayOverrides: Readonly<Record<string, boolean>>;
  readonly marks: Marks;
  /** Class changes that decide what counted (ADR 0042, 0057). Missing in semesters archived before 2026-12-26. */
  readonly swaps?: AppData['swaps'];
  readonly teacherLeaves?: AppData['teacherLeaves'];
  readonly extraClasses?: AppData['extraClasses'];
}

/** A finished semester: a full copy, or numbers typed in from the college portal. */
export interface PastSemester {
  readonly id: string;
  readonly name: string;
  readonly start: IsoDate;
  readonly end: IsoDate;
  readonly minPercent: number;
  readonly snapshot?: SemesterSnapshot;
  readonly totals?: { readonly attended: number; readonly held: number };
  /** Moved here by itself after its final last day (ADR 0050): read-only from then on. */
  readonly locked?: true;
}

export type IdealSetting = TargetSetting;

/** Each account keeps its own plan (ADR 0053): `kyakaru:v1` for a guest, `kyakaru:v1:<id>` once logged in. */
const BASE_KEY = 'kyakaru:v1';
const dataKey = () => scopedKey(BASE_KEY);

export const EMPTY_DATA: AppData = {
  version: 1,
  semester: null,
  subjects: [],
  periods: DEFAULT_PERIODS,
  slots: [],
  entries: [],
  holidayOverrides: {},
  marks: {},
  history: [],
};

let cache: AppData | null = null;
const listeners = new Set<() => void>();

// Logging in, out or switching account swaps the whole plan.
onAccountChange(() => {
  cache = null;
  listeners.forEach((l) => l());
});

function read(): AppData {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(dataKey());
    cache = raw ? migrate({ ...EMPTY_DATA, ...(JSON.parse(raw) as Partial<AppData>), version: 1 }) : EMPTY_DATA;
  } catch {
    // Unreadable: keep the original aside, or the next save would write over it.
    try {
      const raw = window.localStorage.getItem(dataKey());
      if (raw) window.localStorage.setItem(`${dataKey()}:damaged`, raw);
    } catch {
      // Storage blocked: nothing to keep.
    }
    cache = EMPTY_DATA;
  }
  return cache;
}

/** The current data outside React (e.g. for Bunty's pop-up rules). */
export function readData(): AppData {
  return typeof window === 'undefined' ? EMPTY_DATA : read();
}

export const SAVE_FAILED = 'kk:save-failed';

function write(data: AppData): void {
  cache = data;
  try {
    window.localStorage.setItem(dataKey(), JSON.stringify(data));
  } catch {
    // Storage full or blocked: keep working in memory for this visit, and say so (BuntyHost).
    window.dispatchEvent(new Event(SAVE_FAILED));
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === dataKey()) {
      cache = null;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useAppData(): AppData {
  return useSyncExternalStore(subscribe, read, () => EMPTY_DATA);
}

/** True after the first client render, so screens don't flash empty data. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function updateData(change: (data: AppData) => AppData): void {
  write(change(read()));
}

export function replaceData(data: AppData): void {
  write(data);
}

/** A past semester's full copy as app data, for screens that show it read-only. */
export function pastAsData(p: PastSemester): AppData | null {
  return p.snapshot ? { ...EMPTY_DATA, ...p.snapshot } : null;
}

/**
 * Moves the current semester into history and clears it for a new one (ADR 0018).
 * Period timings, holiday switches and the ideal carry over; subjects and the
 * timetable carry over only when asked.
 */
export function startNewSemester(keepSubjectsAndTimetable: boolean, options: { locked?: boolean } = {}): void {
  updateData((d) => {
    if (!d.semester) return d;
    const past: PastSemester = {
      ...(options.locked ? { locked: true as const } : {}),
      id: newId('sem'),
      name: d.semester.name,
      start: d.semester.start,
      end: semesterOverDay(d),
      minPercent: d.semester.minPercent,
      snapshot: {
        semester: d.semester,
        subjects: d.subjects,
        periods: d.periods,
        slots: d.slots,
        entries: d.entries,
        holidayOverrides: d.holidayOverrides,
        marks: d.marks,
        swaps: d.swaps ?? {},
        teacherLeaves: d.teacherLeaves ?? [],
        extraClasses: d.extraClasses ?? [],
      },
    };
    // This semester's official exams become the student's own past record (anchored to this semester).
    const exams = (d.exams ?? []).map((e) =>
      e.source === 'official' ? { ...e, source: 'own' as const, label: `${d.semester!.name} (${e.kind === 'mid' ? 'mid-sem' : 'end-sem'})`, anchor: e.kind === 'mid' ? d.semester!.start : d.semester!.lastTeachingDay } : e,
    );
    return {
      ...d,
      exams,
      history: [...d.history, past],
      semester: null,
      subjects: keepSubjectsAndTimetable ? d.subjects.map((s) => { const { baseline: _b, endedOn: _e, ...rest } = s; return rest; }) : [],
      slots: keepSubjectsAndTimetable ? d.slots.filter((s) => !s.validTo) : [],
      entries: [],
      marks: {},
      swaps: {},
      teacherLeaves: [],
      extraClasses: [],
      leaves: [],
      duties: [],
      chill: undefined,
      comeback: undefined,
      dayPlans: {},
    };
  });
}

/**
 * The day the semester is really over (ADR 0050): the last class day, or the last day of an exam
 * that ends within ~2 months after it (end-sems, labs), whichever is later.
 */
export function semesterOverDay(d: Pick<AppData, 'semester' | 'entries'>): IsoDate {
  const last = d.semester?.lastTeachingDay ?? '1900-01-01';
  const limit = new Date(Date.parse(last) + 60 * 86400000).toISOString().slice(0, 10);
  return d.entries.filter((e) => e.kind === 'exam-period' && e.to > last && e.to <= limit).reduce((m, e) => (e.to > m ? e.to : m), last);
}

export function newId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`;
}

/**
 * Subject colours in fixed order, never red/amber/green (reserved for status, ADR 0009).
 * Checked with the dataviz palette validator on the bone surface: lightness band, chroma,
 * colour-blind separation of neighbours, and ≥ 3:1 contrast all pass.
 */
export const SUBJECT_COLORS = ['#5B3DF5', '#0284C7', '#DB2777', '#0891B2', '#9333EA', '#C2410C', '#1D4ED8', '#BE185D'] as const;

/** The first palette (before the chart check), mapped slot by slot to the checked one. */
const OLD_COLORS: Record<string, string> = {
  '#0EA5E9': '#0284C7',
  '#EC4899': '#DB2777',
  '#8B5CF6': '#0891B2',
  '#06B6D4': '#9333EA',
  '#D946EF': '#C2410C',
  '#475569': '#1D4ED8',
  '#9A3412': '#BE185D',
};

function migrate(data: AppData): AppData {
  if (!data.subjects.some((s) => OLD_COLORS[s.color])) return data;
  return { ...data, subjects: data.subjects.map((s) => (OLD_COLORS[s.color] ? { ...s, color: OLD_COLORS[s.color]! } : s)) };
}

/** Still part of the timetable from today (not ended by a mid-semester change). */
export function isActiveSlot(s: ClassSlot, today: IsoDate): boolean {
  return !s.validTo || s.validTo >= today;
}

/**
 * Takes classes out of the timetable. A class with attendance already marked
 * ends yesterday instead of being deleted, so its record stays (Phase 1 spec:
 * "timetable changes mid-semester, old records stay").
 */
export function retireSlots(d: AppData, ids: ReadonlySet<string>, yesterday: IsoDate): ClassSlot[] {
  const marked = new Set(Object.keys(d.marks).map((k) => k.slice(k.indexOf('|') + 1)));
  return d.slots.flatMap((s) => {
    if (!ids.has(s.id)) return [s];
    if (!marked.has(s.id)) return [];
    // Today's class is already marked: it still counts, so the class ends today.
    const last = d.marks[`${addDays(yesterday, 1)}|${s.id}`] ? addDays(yesterday, 1) : yesterday;
    return [{ ...s, validTo: s.validTo && s.validTo < last ? s.validTo : last }];
  });
}

/**
 * Saves an edited class. Moving one that already has attendance to another day, subject or weight
 * must not rewrite past weeks: the old class ends and the new one starts after it.
 */
export function editSlot(d: AppData, id: string, next: ClassSlot, today: IsoDate): ClassSlot[] {
  const old = d.slots.find((s) => s.id === id);
  const moved = old && (old.weekday !== next.weekday || old.subjectId !== next.subjectId || (old.weight ?? 1) !== (next.weight ?? 1));
  const slots = moved ? retireSlots(d, new Set([id]), addDays(today, -1)) : d.slots;
  const ended = moved ? slots.find((s) => s.id === id) : undefined;
  if (!ended) return d.slots.map((s) => (s.id === id ? next : s));
  return [...slots, { ...next, id: newId('slot'), validFrom: addDays(ended.validTo!, 1) }];
}

/** Ticks a day back on: undoes an end from today, or starts fresh without reaching into past weeks. */
export function resumeSlot(d: AppData, slot: ClassSlot, today: IsoDate): ClassSlot[] {
  const ended = d.slots.filter((s) => s.subjectId === slot.subjectId && s.weekday === slot.weekday && s.validTo);
  const justNow = ended.find((s) => s.validTo! >= addDays(today, -1));
  if (justNow) return d.slots.map((s) => { if (s.id !== justNow.id) return s; const { validTo: _v, ...rest } = s; return rest; });
  return [...d.slots, ended.length ? { ...slot, validFrom: today } : slot];
}

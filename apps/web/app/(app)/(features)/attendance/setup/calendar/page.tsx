'use client';

/**
 * Setup step 4: holidays & calendar (spec §4.2, ADR 0041).
 * Top to bottom: working days, your college's dates (upload or do it yourself),
 * the calendar (a month, or the whole year), and that month's holidays below it.
 */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import {
  WEEKDAY_NAMES,
  addDays,
  builtInHolidays,
  classifyDay,
  holidayId,
  isOnByDefault,
  nationalHolidayEntries,
  roughWeekRange,
  weekdayOf,
  workingDaysSummary,
  type CalendarEntry,
  type DayInfo,
  type DayStatus,
  type IsoDate,
  type NationalHoliday,
  type RoughDate,
  type RoughWeek,
  type Weekday,
} from '@kyakaru/core/calendar';
import { buntyGuess, examEntry } from '@/components/exams-card';
import { HolidayHub } from '@/components/holiday-hub';
import { buntySay } from '@/lib/bunty-bus';
import { impactOf } from '@/lib/trip-impact';
import { Button, Field, PageHeader, Segmented, Sheet, Toggle, inputClass } from '@/components/ui';
import { askFirst } from '@/components/ask-first';
import { allEntries, buildModel, calendarRules, localToday } from '@/lib/model';
import { buntyPrefs } from '@/lib/bunty';
import { newId, readData, updateData, useAppData, useHydrated, type AppData, type PlannedLeave, type StoredEntry } from '@/lib/store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Day colours: never red/amber/green, which mean attendance status (ADR 0009). */
const STATUS_STYLE: Record<DayStatus, { cell: string; label: string; dot: string }> = {
  working: { cell: 'bg-white/80 text-ink', label: 'Class day', dot: 'bg-white ring-1 ring-line' },
  'declared-working': { cell: 'bg-white text-ink ring-2 ring-indigo', label: 'Extra working day', dot: 'bg-white ring-2 ring-indigo' },
  'weekly-off': { cell: 'bg-ink/[.06] text-mute', label: 'Weekly off', dot: 'bg-ink/10' },
  holiday: { cell: 'bg-indigo text-white', label: 'Holiday', dot: 'bg-indigo' },
  'exam-period': { cell: 'bg-ink text-white', label: 'Exams', dot: 'bg-ink' },
  vacation: { cell: 'bg-[#a99bff] text-ink', label: 'Semester break', dot: 'bg-[#a99bff]' },
  'outside-semester': { cell: 'text-ink/25', label: 'Outside semester', dot: 'bg-transparent ring-1 ring-ink/10' },
};

/**
 * What a date can be. "Holiday" from the college and "working day" are set by tapping a day
 * in the calendar; "Add date" is for the student's own day off, local holidays, exams and
 * semester breaks (ADR 0041).
 */
type Kind = 'leave' | 'local' | 'holiday' | 'exam-period' | 'vacation' | 'working-day';

const KIND: Record<Kind, { label: string; emoji: string; hint: string; placeholder: string }> = {
  leave: { label: 'Day off / trip', emoji: '🎒', hint: 'Going home, a trip, a wedding: days you’re away. Classes still happen, so Bunty counts them as bunks and plans around them. Leave analysis checks whether it’s safe and when to book tickets.', placeholder: 'e.g. Going home for Diwali' },
  local: { label: 'Local holiday', emoji: '📌', hint: 'Not on the national list. Every year, a week before, Bunty asks if it’s a holiday again.', placeholder: 'e.g. Shaheed Mela' },
  holiday: { label: 'College holiday', emoji: '🪔', hint: 'The college is closed. No classes, nothing counts.', placeholder: 'e.g. College fest, Foundation day' },
  'exam-period': { label: 'Exams', emoji: '📝', hint: 'No regular classes. Bunty uses these for the exam & trip-home plan.', placeholder: 'e.g. Mid-sem exams' },
  vacation: { label: 'Semester break', emoji: '🏖️', hint: 'The break between semesters. Pick how long it is.', placeholder: 'e.g. Winter break' },
  'working-day': { label: 'Extra working day', emoji: '🏫', hint: 'Classes on a day that’s normally off.', placeholder: 'e.g. Compensatory Saturday' },
};

/** A date being added or edited, from either list it lives in. */
interface Draft {
  readonly kind: Kind;
  readonly from: IsoDate;
  readonly to?: IsoDate;
  readonly name?: string;
  readonly followsWeekday?: Weekday;
  readonly roughStart?: RoughDate;
  /** Where it's stored now, when editing. */
  readonly entryId?: string;
  readonly leaveId?: string;
  /** A trip home after these exams (ADR 0049). */
  readonly afterExam?: string;
}

const draftOfEntry = (e: StoredEntry): Draft => ({
  kind: e.local ? 'local' : e.kind,
  from: e.from,
  to: e.to,
  name: e.name,
  entryId: e.id,
  ...(e.followsWeekday !== undefined ? { followsWeekday: e.followsWeekday } : {}),
  ...(e.roughStart ? { roughStart: e.roughStart } : {}),
});
const draftOfLeave = (l: PlannedLeave): Draft => ({ kind: 'leave', from: l.from, to: l.to, name: l.name, leaveId: l.id, ...(l.afterExam ? { afterExam: l.afterExam } : {}) });

export default function CalendarPage() {
  return (
    <Suspense fallback={null}>
      <CalendarScreen />
    </Suspense>
  );
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ADDABLE: Kind[] = ['leave', 'local'];

/**
 * Deep links from Dates & target (ADR 0048): `?edit=<id>` opens a saved date or trip,
 * `?add=<kind>&from=&to=` opens a new one, `&ret=1` goes back when the sheet closes.
 */
/** A trip home the day after an exam period, tied to it so it moves when the exam dates do. */
function afterExamDraft(exam: StoredEntry): Draft {
  const mid = (exam.examKind ?? 'end') === 'mid';
  const start = addDays(exam.to, 1);
  const label = /^(mid|end)-sem exams$/i.test(exam.name) ? (mid ? 'mid-sems' : 'end-sems') : exam.name;
  return { kind: 'leave', from: start, to: mid ? addDays(start, 2) : start, name: `🏠 Going home after ${label}`, afterExam: exam.id };
}

function draftFromLink(params: URLSearchParams, data: AppData): Draft | null {
  const id = params.get('edit');
  if (id) {
    const e = data.entries.find((x) => x.id === id);
    if (e) return draftOfEntry(e);
    const l = (data.leaves ?? []).find((x) => x.id === id);
    if (l) return draftOfLeave(l);
    return null;
  }
  const after = params.get('after');
  const exam = after ? data.entries.find((x) => x.id === after && x.kind === 'exam-period') : undefined;
  if (exam) return afterExamDraft(exam);
  const kind = params.get('add') as Kind | null;
  const from = params.get('from');
  if (!kind || !ADDABLE.includes(kind) || !from || !ISO.test(from)) return null;
  const to = params.get('to');
  return { kind, from, ...(to && ISO.test(to) && to >= from ? { to } : {}) };
}

function CalendarScreen() {
  const data = useAppData();
  const hydrated = useHydrated();
  if (!hydrated) return null;
  const rules = calendarRules(data);
  if (!rules) {
    return (
      <main className="stagger space-y-5">
        <div style={{ '--i': 0 } as React.CSSProperties}>
          <PageHeader back="/attendance/setup" eyebrow="Step 4 of 4" title={<>Holidays &amp;<br />exams</>} />
        </div>
        <Link
          href="/attendance/setup/semester"
          style={{ '--i': 1 } as React.CSSProperties}
          className="flex flex-col items-center gap-2 rounded-[24px] border-2 border-dashed border-ink/15 px-6 py-10 text-center hover:border-indigo hover:bg-indigo/5"
        >
          <span className="text-4xl animate-bob">🗓️</span>
          <span className="font-bold">Set your semester dates first</span>
          <span className="text-xs text-mute">Then we count the real working days.</span>
        </Link>
      </main>
    );
  }
  return <CalendarEditor data={data} />;
}

function CalendarEditor({ data }: { data: AppData }) {
  const params = useSearchParams();
  const router = useRouter();
  const ret = params.get('ret') === '1';
  const today = localToday();
  const rules = calendarRules(data)!;
  const entries = allEntries(data);
  const summary = workingDaysSummary(rules, entries, today);
  const [month, setMonth] = useState(() => (today >= rules.semesterStart && today <= rules.lastTeachingDay ? today : rules.semesterStart).slice(0, 7));
  const [view, setView] = useState<'month' | 'year'>('month');
  const [dayOpen, setDayOpen] = useState<IsoDate | null>(null);
  const [draft, setDraft] = useState<Draft | null>(() => draftFromLink(new URLSearchParams(params.toString()), data));
  const year = Number(month.slice(0, 4));
  const startFrom = today >= rules.semesterStart ? today : rules.semesterStart;


  return (
    <main className="stagger space-y-5">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader back="/attendance" eyebrow={data.slots.length ? 'Holidays, home trips, days off' : 'Step 4 of 4'} title={<>Holidays &amp;<br />exams</>} />
      </div>
      <p style={{ '--i': 1 } as React.CSSProperties} className="-mt-2 text-sm text-mute">
        Government and college holidays, local holidays, semester breaks, the days you&apos;re away (trips, going home, days off), and days the college gives attendance for (seminar, fest, sports, anything). Exam dates are set in{' '}
        <Link href="/attendance/setup/semester#exams" className="font-bold text-indigo underline-offset-2 hover:underline">
          Dates &amp; target
        </Link>
        .
      </p>

      <section style={{ '--i': 1 } as React.CSSProperties} className="rounded-[28px] bg-ink p-5 text-white">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[64px] leading-[.85] font-black tabular-nums text-[#a99bff] [font-stretch:110%]">{summary.total}</p>
            <p className="mt-2 text-[10px] font-bold tracking-[.25em] text-white/60 uppercase">Working days · {data.semester?.name}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-1 text-right text-sm">
            <span className="text-white/50">Done</span>
            <span className="font-black tabular-nums">{summary.done}</span>
            <span className="text-white/50">Left</span>
            <span className="font-black tabular-nums">{summary.left}</span>
          </div>
        </div>
        <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full origin-left rounded-full bg-[#a99bff] animate-fill" style={{ width: `${summary.total ? (100 * summary.done) / summary.total : 0}%` }} />
        </div>
        <p className="mt-3 text-xs text-white/60">
          Minus {summary.daysOff['weekly-off']} weekly offs, {summary.daysOff.holiday} holidays, {summary.daysOff['exam-period']} exam days and {summary.daysOff.vacation} break days.
        </p>
      </section>

      {/* Your college's dates first: upload the calendar, or put the dates in yourself. */}
      <section style={{ '--i': 2 } as React.CSSProperties} className="space-y-3">
        <div>
          <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">From your college · and you</p>
          <h2 className="text-xl font-black uppercase [font-stretch:120%]">Your dates</h2>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href="/attendance/setup/calendar/import"
            className="group flex flex-col gap-2 rounded-[22px] bg-indigo p-4 text-white shadow-[0_14px_34px_rgb(91_61_245/0.3)] transition-[transform,box-shadow] duration-500 hover:-translate-y-0.5"
          >
            <span className="grid size-10 place-items-center rounded-2xl bg-white/15 text-xl transition-transform duration-500 group-hover:-rotate-6">📅</span>
            <span className="leading-tight font-black uppercase [font-stretch:115%]">Upload your calendar</span>
            <span className="text-[11px] leading-snug text-white/75">Photo, PDF, Excel, Word or paste. You check before saving.</span>
          </Link>
          <button
            type="button"
            onClick={() => setDraft({ kind: 'leave', from: startFrom })}
            className="group flex flex-col gap-2 rounded-[22px] bg-bone-2 p-4 text-left shadow-[0_1px_0_var(--color-line)] transition-[transform,box-shadow] duration-500 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgb(11_11_11/0.08)]"
          >
            <span className="grid size-10 place-items-center rounded-2xl bg-ink text-xl text-white transition-transform duration-500 group-hover:rotate-6">✍️</span>
            <span className="leading-tight font-black uppercase [font-stretch:115%]">Do it myself</span>
            <span className="text-[11px] leading-snug text-mute">Day off, trip, local holiday. Home trips: tap 🏠 below.</span>
          </button>
        </div>
        <HolidayHub
          onEdit={(id) => {
            const e = data.entries.find((x) => x.id === id);
            if (e) return setDraft(draftOfEntry(e));
            const l = (data.leaves ?? []).find((x) => x.id === id);
            if (l) setDraft(draftOfLeave(l));
          }}
          onAdd={(kind, from, o = {}) => {
            const exam = o.afterExam ? data.entries.find((x) => x.id === o.afterExam) : undefined;
            setDraft({
              ...(exam ? afterExamDraft(exam) : { kind, from }),
              ...(o.to ? { to: o.to } : {}),
              ...(o.name ? { name: o.name } : {}),
            });
          }}
        />
      </section>

      {/* The calendar: one month big, or the whole year at a glance. */}
      <section style={{ '--i': 3 } as React.CSSProperties} className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={view === 'month' ? 'Previous month' : 'Previous year'}
              onClick={() => setMonth(view === 'month' ? shiftMonth(month, -1) : `${year - 1}${month.slice(4)}`)}
              className="grid size-9 place-items-center rounded-full bg-white/70 font-black transition-transform hover:-translate-x-0.5"
            >
              ‹
            </button>
            <h2 key={view + month} className="min-w-[8.5rem] text-center text-base whitespace-nowrap font-black uppercase [font-stretch:110%] animate-rise sm:text-lg">
              {view === 'month' ? `${MONTHS_LONG[Number(month.slice(5, 7)) - 1]} ${year}` : year}
            </h2>
            <button
              type="button"
              aria-label={view === 'month' ? 'Next month' : 'Next year'}
              onClick={() => setMonth(view === 'month' ? shiftMonth(month, 1) : `${year + 1}${month.slice(4)}`)}
              className="grid size-9 place-items-center rounded-full bg-white/70 font-black transition-transform hover:translate-x-0.5"
            >
              ›
            </button>
          </div>
          <div className="w-40">
            <Segmented
              label="Calendar view"
              size="sm"
              value={view}
              options={[
                { value: 'month', label: 'Month' },
                { value: 'year', label: 'Year' },
              ]}
              onChange={setView}
            />
          </div>
        </div>

        {view === 'month' ? (
          <MonthGrid key={month} month={month} data={data} today={today} onPick={setDayOpen} />
        ) : (
          <YearGrid
            year={year}
            data={data}
            today={today}
            onMonth={(m) => {
              setMonth(m);
              setView('month');
            }}
          />
        )}
        <Legend />
      </section>

      {view === 'month' && (
        <section style={{ '--i': 4 } as React.CSSProperties}>
          <MonthHolidays month={month} data={data} today={today} onEdit={(d) => setDraft(d)} />
        </section>
      )}

      {dayOpen && (
        <DaySheet
          date={dayOpen}
          info={classifyDay(dayOpen, rules, entries)}
          data={data}
          onClose={() => setDayOpen(null)}
          onAdd={(kind) => {
            setDayOpen(null);
            setDraft({ kind, from: dayOpen });
          }}
          onEdit={(d) => {
            setDayOpen(null);
            setDraft(d);
          }}
        />
      )}
      {draft && (
        <EntrySheet
          key={draft.entryId ?? draft.leaveId ?? 'new'}
          initial={draft}
          onClose={() => {
            setDraft(null);
            if (ret) router.back();
          }}
        />
      )}
    </main>
  );
}

function shiftMonth(month: string, by: number): string {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
function fmtDate(d: IsoDate): string {
  return `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
}
function fmtRange(from: IsoDate, to: IsoDate): string {
  return from === to ? `${WEEKDAY_NAMES[weekdayOf(from)].slice(0, 3)}, ${fmtDate(from)}` : `${fmtDate(from)} – ${fmtDate(to)}`;
}
const ORDINAL: Record<string, string> = { '1': '1st', '2': '2nd', '3': '3rd', '4': '4th', last: 'last' };
function roughLabel(r: RoughDate, from: IsoDate, to: IsoDate): string {
  const weeks = Math.round((Date.parse(to) - Date.parse(from)) / 86400000 + 1) / 7;
  return `~ ${ORDINAL[String(r.week)]} week of ${MONTHS[Number(r.month.slice(5, 7)) - 1]} · about ${weeks} week${weeks === 1 ? '' : 's'}`;
}
const daysIn = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
const dateIn = (month: string, day: number) => `${month}-${String(day).padStart(2, '0')}`;

/**
 * How a day looks, for any year: inside the semester it's the real status; outside it,
 * holidays still show (faded) so the whole year can be read at a glance.
 */
function useDayLook(data: AppData, years: readonly number[]) {
  return useMemo(() => {
    const rules = calendarRules(data)!;
    const entries: CalendarEntry[] = [...nationalHolidayEntries(years, data.holidayOverrides), ...data.entries];
    const leaves = data.leaves ?? [];
    return (date: IsoDate) => {
      const info = classifyDay(date, rules, entries);
      const outsideHoliday = info.status === 'outside-semester' && entries.some((e) => e.kind === 'holiday' && e.from <= date && date <= e.to);
      const leave = leaves.some((l) => l.from <= date && date <= l.to);
      return { info, outsideHoliday, leave };
    };
  }, [data, years]);
}

/* ------------------------------------------------------------------ one month */

function MonthGrid({ month, data, today, onPick }: { month: string; data: AppData; today: IsoDate; onPick: (d: IsoDate) => void }) {
  const years = useMemo(() => [Number(month.slice(0, 4))], [month]);
  const look = useDayLook(data, years);
  const lead = (weekdayOf(`${month}-01`) + 6) % 7; // Monday-first grid
  const days: DayInfo[] = Array.from({ length: daysIn(month) }, (_, i) => look(dateIn(month, i + 1)).info);

  return (
    <div className="rounded-[24px] bg-bone-2 p-3 shadow-[0_1px_0_var(--color-line)]">
      <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[10px] font-black tracking-wider text-mute uppercase">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {days.map((d, i) => {
          const { outsideHoliday, leave } = look(d.date);
          const style = STATUS_STYLE[d.status];
          const isToday = d.date === today;
          return (
            <button
              key={d.date}
              onClick={() => onPick(d.date)}
              style={{ animationDelay: `${i * 12}ms` }}
              aria-label={`${fmtDate(d.date)}: ${d.entry?.name ?? (outsideHoliday ? 'Holiday' : style.label)}${leave ? ', trip or day off' : ''}`}
              className={`relative aspect-square rounded-xl text-sm font-bold tabular-nums animate-pop transition-transform duration-200 hover:z-10 hover:scale-110 ${
                outsideHoliday ? 'bg-indigo/20 text-indigo' : style.cell
              } ${isToday ? 'outline-2 outline-offset-2 outline-ink' : ''}`}
            >
              {Number(d.date.slice(8, 10))}
              {d.entry?.mayShift && <span className="absolute top-1 right-1 size-1 rounded-full bg-current opacity-70" />}
              {leave && <span className="absolute -top-1 -right-1 text-[11px] leading-none">🎒</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the whole year */

function YearGrid({ year, data, today, onMonth }: { year: number; data: AppData; today: IsoDate; onMonth: (m: string) => void }) {
  const years = useMemo(() => [year], [year]);
  const look = useDayLook(data, years);
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
      {MONTHS_LONG.map((name, mi) => {
        const month = `${year}-${String(mi + 1).padStart(2, '0')}`;
        const lead = (weekdayOf(`${month}-01`) + 6) % 7;
        let holidays = 0;
        const cells = Array.from({ length: daysIn(month) }, (_, i) => {
          const date = dateIn(month, i + 1);
          const { info, outsideHoliday, leave } = look(date);
          if (info.status === 'holiday' || outsideHoliday) holidays++;
          const cls = outsideHoliday ? 'bg-indigo/30' : info.status === 'outside-semester' ? 'bg-ink/[.04]' : STATUS_STYLE[info.status].dot.replace(/ring-\S+/g, '');
          return <span key={date} className={`aspect-square rounded-[3px] ${cls} ${leave ? 'outline outline-1 outline-indigo' : ''} ${date === today ? 'outline outline-2 outline-ink' : ''}`} />;
        });
        return (
          <button
            key={month}
            type="button"
            onClick={() => onMonth(month)}
            style={{ animationDelay: `${mi * 30}ms` }}
            className="group rounded-[18px] bg-bone-2 p-2.5 text-left shadow-[0_1px_0_var(--color-line)] animate-rise transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgb(11_11_11/0.08)]"
          >
            <span className="flex items-baseline justify-between px-0.5 pb-1.5">
              <span className="text-xs font-black uppercase [font-stretch:115%]">{name.slice(0, 3)}</span>
              {holidays > 0 && <span className="text-[10px] font-bold text-indigo">{holidays} off</span>}
            </span>
            <span className="grid grid-cols-7 gap-[3px]">
              {Array.from({ length: lead }, (_, i) => (
                <span key={`l-${i}`} />
              ))}
              {cells}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Legend() {
  const shown: DayStatus[] = ['working', 'holiday', 'exam-period', 'vacation', 'weekly-off', 'declared-working'];
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1.5 px-1">
      {shown.map((s) => (
        <span key={s} className="flex items-center gap-1.5 text-[11px] font-semibold text-mute">
          <span className={`size-2.5 rounded-full ${STATUS_STYLE[s].dot}`} />
          {STATUS_STYLE[s].label}
        </span>
      ))}
      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-mute">🎒 Trip / day off</span>
    </div>
  );
}

/* ------------------------------------------------------------------ this month's holidays */

/**
 * Under the calendar: the holidays in the month on screen (or just this week), national and
 * festival ones with their on/off switch, plus your own dates. Replaces the old semester-long list.
 */
function MonthHolidays({ month, data, today, onEdit }: { month: string; data: AppData; today: IsoDate; onEdit: (d: Draft) => void }) {
  const [range, setRange] = useState<'week' | 'month'>('month');
  const monday = addDays(today, -((weekdayOf(today) + 6) % 7));
  const [from, to] = range === 'week' ? [monday, addDays(monday, 6)] : [`${month}-01`, dateIn(month, daysIn(month))];
  const years = [...new Set([Number(from.slice(0, 4)), Number(to.slice(0, 4))])];
  const builtIn = builtInHolidays(years).filter((h) => h.date >= from && h.date <= to);
  const own = [
    ...data.entries.filter((e) => e.from <= to && e.to >= from).map((e) => ({ key: e.id, date: e.from < from ? from : e.from, name: e.name, label: `${KIND[e.local ? 'local' : e.kind].label} · ${fmtRange(e.from, e.to)}`, draft: draftOfEntry(e) })),
    ...(data.leaves ?? []).filter((l) => l.from <= to && l.to >= from).map((l) => ({ key: l.id, date: l.from < from ? from : l.from, name: l.name, label: `Trip / day off · ${fmtRange(l.from, l.to)}`, draft: draftOfLeave(l) })),
  ];
  const isOn = (h: NationalHoliday) => data.holidayOverrides[holidayId(h)] ?? isOnByDefault(h);
  const rows = [
    ...builtIn.map((h) => ({ key: holidayId(h), date: h.date, h })),
    ...own.map((o) => ({ key: o.key, date: o.date, o })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const title = range === 'week' ? 'This week' : MONTHS_LONG[Number(month.slice(5, 7)) - 1];

  return (
    <div className="space-y-3 rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Indian calendar · all religions</p>
          <h3 className="text-lg leading-tight font-black uppercase [font-stretch:120%]">
            Holidays <span className="text-indigo">· {title}</span>
          </h3>
        </div>
        <div className="w-full shrink-0 sm:w-48">
          <Segmented
            label="Show holidays for"
            size="sm"
            value={range}
            options={[
              { value: 'week', label: 'This week' },
              { value: 'month', label: 'Month' },
            ]}
            onChange={setRange}
          />
        </div>
      </div>
      <p className="text-xs text-mute">National holidays are on. Switch on the festivals your college also closes for. Dates from drikpanchang&apos;s Indian calendar.</p>
      {rows.length === 0 ? (
        <p className="py-3 text-center text-sm text-mute">No holidays {range === 'week' ? 'this week' : 'this month'}. 😐</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r, i) => {
            const date = r.date;
            const head = (on: boolean) => (
              <span className={`w-12 shrink-0 text-center leading-none ${on ? 'text-indigo' : 'text-mute'}`}>
                <span className="block text-xl font-black tabular-nums">{Number(date.slice(8, 10))}</span>
                <span className="text-[10px] font-bold uppercase">{WEEKDAY_NAMES[weekdayOf(date)].slice(0, 3)}</span>
              </span>
            );
            if ('h' in r && r.h) {
              const h = r.h;
              const id = holidayId(h);
              const on = isOn(h);
              return (
                <li key={r.key} style={{ animationDelay: `${i * 35}ms` }} className="flex items-center gap-3 py-2.5 animate-rise">
                  {head(on)}
                  <span className="min-w-0 flex-1">
                    <span className="block line-clamp-2 text-sm leading-tight font-bold">{h.name}</span>
                    <span className="text-[11px] text-mute">
                      {h.religion} · {h.type === 'gazetted' ? 'national holiday' : 'festival'}
                      {h.mayShift ? ' · moon-sighting' : ''}
                    </span>
                  </span>
                  <Toggle label={`${h.name} is a day off`} checked={on} onChange={(v) => updateData((d) => ({ ...d, holidayOverrides: { ...d.holidayOverrides, [id]: v } }))} />
                </li>
              );
            }
            const o = (r as { o: (typeof own)[number] }).o;
            return (
              <li key={r.key} style={{ animationDelay: `${i * 35}ms` }} className="animate-rise">
                <button type="button" onClick={() => onEdit(o.draft)} className="flex w-full items-center gap-3 py-2.5 text-left">
                  {head(true)}
                  <span className="min-w-0 flex-1">
                    <span className="block line-clamp-2 text-sm leading-tight font-bold">{o.name}</span>
                    <span className="text-[11px] text-mute">{o.label}</span>
                  </span>
                  <span className="text-mute">✎</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ tap a day */

function DaySheet({
  date,
  info,
  data,
  onClose,
  onAdd,
  onEdit,
}: {
  date: IsoDate;
  info: DayInfo;
  data: AppData;
  onClose: () => void;
  onAdd: (kind: Kind) => void;
  onEdit: (d: Draft) => void;
}) {
  const own = data.entries.filter((e) => e.from <= date && date <= e.to);
  const leaves = (data.leaves ?? []).filter((l) => l.from <= date && date <= l.to);
  const builtIn = builtInHolidays([Number(date.slice(0, 4))]).filter((h) => h.date === date);
  const choices: Kind[] = info.isWorkingDay ? ['leave', 'local', 'holiday'] : ['working-day', 'holiday', 'local'];
  return (
    <Sheet open onClose={onClose} title={`${WEEKDAY_NAMES[weekdayOf(date)].slice(0, 3)}, ${fmtDate(date)}`}>
      <div className={`rounded-2xl p-4 ${STATUS_STYLE[info.status].cell}`}>
        <p className="text-[10px] font-bold tracking-[.25em] uppercase opacity-70">{STATUS_STYLE[info.status].label}</p>
        <p className="text-lg font-black">{info.entry?.name ?? (info.isWorkingDay ? 'Classes as per timetable' : 'No classes')}</p>
        {info.timetableWeekday !== null && info.timetableWeekday !== weekdayOf(date) && <p className="text-sm opacity-80">Runs the {WEEKDAY_NAMES[info.timetableWeekday]} timetable</p>}
        {info.entry?.mayShift && <p className="text-sm opacity-80">Moon-sighting date: can move by a day.</p>}
      </div>

      {builtIn.map((h) => (
        <BuiltInRow key={holidayId(h)} h={h} data={data} />
      ))}

      {[...own.map((e) => ({ key: e.id, name: e.name, label: `${KIND[e.local ? 'local' : e.kind].label} · ${fmtRange(e.from, e.to)}`, d: draftOfEntry(e) })), ...leaves.map((l) => ({ key: l.id, name: l.name, label: `Trip / day off · ${fmtRange(l.from, l.to)}`, d: draftOfLeave(l) }))].map((x) => (
        <button key={x.key} onClick={() => onEdit(x.d)} className="flex w-full items-center justify-between rounded-2xl bg-white/60 p-4 text-left hover:bg-white">
          <span>
            <span className="block font-bold">{x.name}</span>
            <span className="text-xs text-mute">{x.label}</span>
          </span>
          <span className="text-mute">✎</span>
        </button>
      ))}

      <p className="pt-1 text-[10px] font-bold tracking-[.25em] text-mute uppercase">Mark this day as</p>
      <div className="grid grid-cols-2 gap-2">
        {choices.map((k, i) => (
          <Button key={k} variant="soft" className={i === 0 ? 'col-span-2' : ''} onClick={() => onAdd(k)}>
            {KIND[k].emoji} {KIND[k].label}
          </Button>
        ))}
      </div>
    </Sheet>
  );
}

function BuiltInRow({ h, data }: { h: NationalHoliday; data: AppData }) {
  const id = holidayId(h);
  const on = data.holidayOverrides[id] ?? isOnByDefault(h);
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/60 p-4">
      <span className="min-w-0">
        <span className="block font-bold">{h.name}</span>
        <span className="text-xs text-mute">
          {h.religion} · {h.type === 'gazetted' ? 'national holiday' : 'festival'} {on ? '· day off' : '· classes on'}
        </span>
      </span>
      <Toggle label={`${h.name} is a day off`} checked={on} onChange={(v) => updateData((d) => ({ ...d, holidayOverrides: { ...d.holidayOverrides, [id]: v } }))} />
    </div>
  );
}

/* ------------------------------------------------------------------ add / edit a date */

/** "Do it myself" shows these three (exams are set in Dates & target, ADR 0049); college holidays and working days come from tapping a day. */
const ADD_KINDS: Kind[] = ['leave', 'local'];
const BREAK_WEEKS = [1, 2, 3, 4, 6, 8];
const ROUGH_WEEKS: { value: RoughWeek; label: string }[] = [
  { value: 1, label: '1st week' },
  { value: 2, label: '2nd week' },
  { value: 3, label: '3rd week' },
  { value: 4, label: '4th week' },
  { value: 'last', label: 'Last week' },
];

/** Quick picks for a trip's name (ADR 0048). */
const TRIP_KINDS = ['🏠 Going home', '🎒 Trip', '⛰️ Hiking', '🎉 Wedding / function', '🏆 Fest / event', '🤒 Sick'];

/**
 * Saving a trip (ADR 0050): Bunty checks it straight away. Risky → "I don't think you should do
 * that", with a way to Leave analysis for better dates. Careful → a softer note. Fine → a thumbs up.
 */
function checkTrip(id: string, label: string, from: IsoDate, to: IsoDate) {
  label = label.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '');
  const now = readData();
  const today = localToday();
  const model = buildModel(now, today);
  if (!model.ready || to < today) return;
  const impact = impactOf(model, now, today, from, to, id);
  if (impact.classes === 0) return;
  const en = buntyPrefs(now).lang === 'english';
  const know = { label: en ? 'Know more →' : 'Aur jaan →', run: () => window.location.assign(`/attendance/leave?trip=${id}`) };
  const red = impact.subjects.filter((s) => s.status === 'danger').length;
  if (impact.verdict === 'risky') {
    buntySay(
      {
        tone: 'danger',
        title: en ? 'I don’t think you should do that 🚫' : 'Mujhe nahi lagta tujhe aisa karna chahiye 🚫',
        text: en
          ? `“${label}” misses ${impact.classes} classes and puts ${red} subject${red === 1 ? '' : 's'} below the line. Leave analysis has safer dates.`
          : `“${label}” mein ${impact.classes} classes chhootengi, ${red} subject line ke neeche. Leave analysis mein safe dates hain.`,
      },
      { action: know },
    );
  } else if (impact.verdict === 'careful') {
    buntySay(
      { tone: 'warn', title: en ? 'Saved, but careful 🎒' : 'Save ho gaya, par sambhal ke 🎒', text: en ? `It uses your emergency bunks (${impact.classes} classes).` : `Emergency bunks lag jayenge (${impact.classes} classes).` },
      { action: know },
    );
  } else {
    buntySay({ tone: 'cheer', title: en ? 'Trip looks safe ✓' : 'Trip safe hai ✓', text: en ? `${impact.classes} classes missed, your target holds.` : `${impact.classes} classes jayengi, target safe hai.` });
  }
}

function EntrySheet({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  if (initial.kind === 'vacation') {
    return (
      <Sheet open onClose={onClose} title={initial.name ?? 'Semester break'}>
        <p className="rounded-2xl bg-indigo/10 px-3.5 py-3 text-sm leading-snug">
          🏖️ {fmtRange(initial.from, initial.to ?? initial.from)}. Semester breaks are set and changed in one place: <b>Dates &amp; target</b>.
        </p>
        <Link href="/attendance/setup/semester#breaks" className="block">
          <Button variant="accent" className="w-full">
            Change it in Dates &amp; target →
          </Button>
        </Link>
      </Sheet>
    );
  }
  if (initial.kind === 'exam-period') {
    return (
      <Sheet open onClose={onClose} title={initial.name ?? 'Exams'}>
        <p className="rounded-2xl bg-indigo/10 px-3.5 py-3 text-sm leading-snug">
          📝 {fmtRange(initial.from, initial.to ?? initial.from)}. Exam dates are set and changed in one place: <b>Dates &amp; target</b>, where you can give them roughly or paper by paper.
        </p>
        <Link href="/attendance/setup/semester#exams" className="block">
          <Button variant="accent" className="w-full">
            Change exam dates →
          </Button>
        </Link>
      </Sheet>
    );
  }
  return <EntryForm initial={initial} onClose={onClose} />;
}

function EntryForm({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const data = useAppData();
  const [afterExam, setAfterExam] = useState<string | undefined>(initial.afterExam);
  const editing = !!(initial.entryId || initial.leaveId);
  const kinds = ADD_KINDS.includes(initial.kind) ? ADD_KINDS : [initial.kind, ...ADD_KINDS];
  const [kind, setKind] = useState<Kind>(initial.kind);
  const [name, setName] = useState(initial.name ?? '');
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to ?? (initial.kind === 'vacation' ? addDays(initial.from, 13) : initial.from));
  const [follows, setFollows] = useState<Weekday | null>(initial.followsWeekday ?? null);
  // Exams and breaks can be given roughly: "2nd week of March, about 2 weeks" (ADR 0042).
  const [rough, setRough] = useState<RoughDate | null>(initial.roughStart ?? null);
  const roughWeeks = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 86400000 + 1) / 7 | 0);
  const canRough = kind === 'exam-period' || kind === 'vacation';
  const applyRough = (r: RoughDate, weeks: number) => {
    const start = roughWeekRange(r).from;
    setRough(r);
    setFrom(start);
    setTo(addDays(start, weeks * 7 - 1));
  };
  const ok = !!from && !!to && to >= from;
  const breakDays = ok ? Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1 : 0;

  const save = () => {
    const label = name.trim() || KIND[kind].label;
    const leaveId = kind === 'leave' ? (initial.leaveId ?? newId('leave')) : undefined;
    updateData((d) => {
      // Take it out of wherever it was, then put it where its kind belongs.
      const entries = d.entries.filter((e) => e.id !== initial.entryId);
      const leaves = (d.leaves ?? []).filter((l) => l.id !== initial.leaveId);
      if (kind === 'leave') return { ...d, entries, leaves: [...leaves, { id: leaveId!, name: label, from, to, ...(afterExam ? { afterExam } : {}) }] };
      const entry: StoredEntry = {
        id: initial.entryId ?? newId('cal'),
        kind: kind === 'local' ? 'holiday' : kind,
        name: label,
        from,
        to,
        source: kind === 'local' || kind === 'vacation' ? 'manual' : 'college',
        ...(kind === 'working-day' && follows !== null ? { followsWeekday: follows } : {}),
        ...(kind === 'local' ? { local: true as const } : {}),
        ...(canRough && rough ? { roughStart: rough } : {}),
      };
      return { ...d, entries: [...entries, entry], leaves };
    });
    onClose();
    if (leaveId) checkTrip(leaveId, label, from, to);
  };
  const remove = async () => {
    if (!editing || !(await askFirst(`Delete “${initial.name}”?`))) return;
    updateData((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== initial.entryId), leaves: (d.leaves ?? []).filter((l) => l.id !== initial.leaveId) }));
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={editing ? 'Edit date' : 'Add a date'}
      footer={
        <>
          {editing && (
            <Button variant="danger" onClick={remove}>
              Delete
            </Button>
          )}
          <Button variant="accent" className="flex-1" disabled={!ok} onClick={save}>
            {editing ? 'Save' : 'Add'}
          </Button>
        </>
      }
    >
      <Field label="What is it">
        {() => (
          <div className="grid grid-cols-2 gap-2">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => {
                  setKind(k);
                  if (k === 'vacation' && to === from) setTo(addDays(from, 13));
                }}
                className={`flex items-center gap-2 rounded-2xl px-3 py-3 text-left text-sm font-bold transition-all duration-300 active:scale-95 ${kind === k ? 'bg-ink text-white' : 'bg-white/70 text-ink hover:bg-white'}`}
              >
                <span className="text-lg">{KIND[k].emoji}</span>
                {KIND[k].label}
              </button>
            ))}
          </div>
        )}
      </Field>
      <p className="-mt-1 rounded-2xl bg-indigo/10 px-3.5 py-2.5 text-xs leading-snug text-ink/80">{KIND[kind].hint}</p>
      {!kinds.includes('holiday') && <p className="-mt-2 px-1 text-[11px] text-mute">College closed on a day? Tap that day in the calendar.</p>}
      {kind === 'leave' && (
        <div className="flex flex-wrap gap-1.5">
          {(['mid', 'end'] as const).map((k) => {
            // Going home after exams: the day after the last paper (yours, else Bunty's guess).
            const e = examEntry(data, k);
            const g = e ? null : buntyGuess(data, k);
            const last = e?.to ?? g?.end.to;
            if (!last) return null;
            const label = k === 'mid' ? '🏠 Going home after mid-sems' : '🏠 Going home after end-sems';
            return (
              <button
                key={k}
                type="button"
                aria-pressed={name === label}
                onClick={() => {
                  const start = addDays(last, 1);
                  setName(label);
                  setFrom(start);
                  setTo(k === 'mid' ? addDays(start, 2) : start);
                  setAfterExam(e?.id);
                }}
                className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-all duration-300 active:scale-95 ${name === label ? 'bg-indigo text-white' : 'bg-indigo/10 text-indigo hover:bg-indigo/15'}`}
              >
                {label.replace('🏠 Going home', '🏠 Home')}
                {!e && <span className="opacity-60"> (guess)</span>}
              </button>
            );
          })}
          {TRIP_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={name === k}
              onClick={() => {
                setName(k);
                setAfterExam(undefined);
              }}
              className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-all duration-300 active:scale-95 ${name === k ? 'bg-ink text-white' : 'bg-bone-2 text-mute hover:text-ink'}`}
            >
              {k}
            </button>
          ))}
        </div>
      )}
      <Field label={kind === 'leave' ? 'What for' : 'Name'}>{(id) => <input id={id} className={inputClass} placeholder={KIND[kind].placeholder} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      {canRough && (
        <Segmented<'exact' | 'rough'>
          label="Dates"
          size="sm"
          value={rough ? 'rough' : 'exact'}
          options={[
            { value: 'exact', label: 'Exact dates' },
            { value: 'rough', label: 'Roughly' },
          ]}
          onChange={(v) => (v === 'exact' ? setRough(null) : applyRough({ month: from.slice(0, 7), week: 2 }, kind === 'vacation' ? Math.max(roughWeeks, 2) : Math.max(1, Math.min(roughWeeks, 3))))}
        />
      )}
      {canRough && rough ? (
        <div className="space-y-3 rounded-2xl bg-white/60 p-3.5">
          <Field label={kind === 'vacation' ? 'Starts around' : 'Exams start around'}>
            {(id) => <input id={id} type="month" className={inputClass} value={rough.month} onChange={(e) => e.target.value && applyRough({ ...rough, month: e.target.value }, roughWeeks)} />}
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {ROUGH_WEEKS.map((w) => (
              <button
                key={String(w.value)}
                type="button"
                aria-pressed={rough.week === w.value}
                onClick={() => applyRough({ ...rough, week: w.value }, roughWeeks)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${rough.week === w.value ? 'bg-indigo text-white' : 'bg-ink/5 text-mute hover:text-ink'}`}
              >
                {w.label}
              </button>
            ))}
          </div>
          <Field label="Lasts about">
            {() => (
              <div className="flex flex-wrap gap-1.5">
                {(kind === 'vacation' ? BREAK_WEEKS : [1, 2, 3, 4]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={roughWeeks === w}
                    onClick={() => applyRough(rough, w)}
                    className={`rounded-full px-3.5 py-2 text-xs font-bold transition-all active:scale-95 ${roughWeeks === w ? 'bg-ink text-white' : 'bg-white/70 text-mute hover:text-ink'}`}
                  >
                    {w} week{w === 1 ? '' : 's'}
                  </button>
                ))}
              </div>
            )}
          </Field>
          <p className="text-xs text-mute">
            Bunty takes {fmtRange(from, to)}. Change it to exact dates once the date sheet is out.
          </p>
        </div>
      ) : (
      <div className="grid grid-cols-2 gap-3">
        <Field label={kind === 'vacation' ? 'Break starts' : 'From'}>
          {(id) => (
            <input
              id={id}
              type="date"
              className={inputClass}
              value={from}
              onChange={(e) => {
                const next = e.target.value;
                // Keep a break's length when its start moves.
                if (kind === 'vacation' && ok) setTo(addDays(next, breakDays - 1));
                else if (next > to) setTo(next);
                setFrom(next);
              }}
            />
          )}
        </Field>
        <Field label={kind === 'vacation' ? 'Break ends' : 'To'} error={!ok && to ? 'Must be on or after From' : null}>
          {(id) => <input id={id} type="date" className={inputClass} value={to} min={from} onChange={(e) => setTo(e.target.value)} />}
        </Field>
      </div>
      )}
      {kind === 'vacation' && !rough && (
        <Field label="How long is the break?" hint={ok ? `${breakDays} days` : undefined}>
          {() => (
            <div className="flex flex-wrap gap-1.5">
              {BREAK_WEEKS.map((w) => {
                const on = breakDays === w * 7;
                return (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setTo(addDays(from, w * 7 - 1))}
                    className={`rounded-full px-3.5 py-2 text-xs font-bold transition-all active:scale-95 ${on ? 'bg-ink text-white' : 'bg-white/70 text-mute hover:text-ink'}`}
                  >
                    {w} week{w === 1 ? '' : 's'}
                  </button>
                );
              })}
            </div>
          )}
        </Field>
      )}
      {kind === 'working-day' && (
        <Field label="Which timetable runs that day" hint="Colleges often say “Saturday will follow Monday's timetable”.">
          {() => (
            <Segmented<Weekday | -1>
              label="Timetable"
              size="sm"
              value={follows ?? -1}
              options={[{ value: -1, label: 'Own' }, ...([1, 2, 3, 4, 5, 6] as Weekday[]).map((d) => ({ value: d, label: WEEKDAY_NAMES[d].slice(0, 3) }))]}
              onChange={(v) => setFollows(v === -1 ? null : (v as Weekday))}
            />
          )}
        </Field>
      )}
    </Sheet>
  );
}


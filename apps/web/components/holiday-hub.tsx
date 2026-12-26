'use client';

/**
 * Holidays & exams, one job per button (ADR 0050). Exams and semester breaks are shown here
 * (they're days off) but set in Dates & target. Home trips, days off and local holidays are
 * planned here. Leave analysis checks every trip; Bunty warns when one is risky.
 */
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { DutySheet, dutyEmoji, type DutyDraft } from '@/components/duty-sheet';
import { TeacherLeaveSheet, type TeacherLeaveDraft } from '@/components/teacher-leave-sheet';
import { WEEKDAY_NAMES, addDays, compareDates, weekdayOf, type IsoDate } from '@kyakaru/core/calendar';
import { afterExams } from '@/components/exams-card';
import { EXAM_TYPE, examLabel, examList } from '@/lib/exams';
import { localToday, useModel } from '@/lib/model';
import { stayAdvice } from '@/lib/trip-impact';
import { useAppData, type AppData, type PlannedLeave, type StoredEntry } from '@/lib/store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const d = (x: IsoDate) => `${Number(x.slice(8, 10))} ${MONTHS[Number(x.slice(5, 7)) - 1]}`;
const day = (x: IsoDate) => `${WEEKDAY_NAMES[weekdayOf(x)]!.slice(0, 3)}, ${d(x)}`;
const range = (a: IsoDate, b: IsoDate) => (a === b ? d(a) : `${d(a)} – ${d(b)}`);
const daysTo = (a: IsoDate, b: IsoDate) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export type AddKind = 'leave' | 'local';
export interface AddOptions {
  readonly to?: IsoDate;
  readonly afterExam?: string;
  readonly name?: string;
}

type Tab = 'all' | 'exams' | 'breaks' | 'home' | 'off' | 'local' | 'teacher' | 'duty';
const TABS: { id: Tab; emoji: string; label: string; does: string }[] = [
  { id: 'all', emoji: '📅', label: 'All', does: 'Everything coming up, in date order.' },
  { id: 'exams', emoji: '📝', label: 'Exams', does: 'Mid-sems, end-sems, lab exams. No classes count on these days. Set and changed in Dates & target.' },
  { id: 'breaks', emoji: '🏖️', label: 'Breaks', does: 'Semester breaks (up to 2). No classes. Set and changed in Dates & target.' },
  { id: 'home', emoji: '🏠', label: 'Home trips', does: 'Going home: after a mid-sem, after end-sems, or any dates. Bunty says how long you can stay.' },
  { id: 'off', emoji: '🎒', label: 'Days off', does: 'Your own days off and trips: a wedding, a hike, a fest. Classes still happen, so they count as bunks.' },
  { id: 'local', emoji: '📌', label: 'Local holidays', does: 'Holidays not on the national list. Name optional. Bunty asks about them again next year.' },
  { id: 'duty', emoji: '🎓', label: 'Attendance given', does: 'Seminar, workshop, cultural program, sports, anything: the HOD gives attendance for these days, so your classes count as attended.' },
  { id: 'teacher', emoji: '👨‍🏫', label: 'Teacher on leave', does: 'A teacher is away for some days: only their subjects’ classes don’t happen, so they don’t count. Everything else stays the same.' },
];

const isHome = (l: PlannedLeave) => !!l.afterExam || l.name.startsWith('🏠');
const emojiOf = (name: string, fallback: string) => (/^\p{Extended_Pictographic}/u.test(name) ? [...name][0]! : fallback);
const clean = (name: string) => name.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '');

interface Row {
  readonly key: string;
  readonly tab: Exclude<Tab, 'all'> | 'other';
  readonly icon: string;
  readonly title: string;
  readonly from: IsoDate;
  readonly to: IsoDate;
  readonly tag?: { readonly label: string; readonly cls: string };
  readonly action: string;
  readonly act: () => void;
  readonly extra?: { readonly href: string; readonly label: string };
}

export function HolidayHub({ onEdit, onAdd }: { onEdit: (id: string) => void; onAdd: (kind: AddKind, from: IsoDate, options?: AddOptions) => void }) {
  const data = useAppData();
  const router = useRouter();
  const today = localToday();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => (params.get('teacher') ? 'teacher' : typeof window !== 'undefined' && TABS.some((t) => `#${t.id}` === window.location.hash) ? (window.location.hash.slice(1) as Tab) : 'all'));
  // "?teacher=<subjectId>&from=<date>": from "No class" on Today, Bunty's "away for longer?" (ADR 0057).
  const [teacherDraft, setTeacherDraft] = useState<TeacherLeaveDraft | null>(() => {
    const sub = params.get('teacher');
    const from = params.get('from');
    return sub ? { subjectIds: [sub], ...(from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? { from } : {}) } : null;
  });
  const [dutyDraft, setDutyDraft] = useState<DutyDraft | null>(null);
  const sem = data.semester;
  if (!sem) return null;

  const rows: Row[] = [];
  const list = examList(data);
  for (const x of list) {
    if (x.to < today) continue;
    rows.push({
      key: x.id,
      tab: 'exams',
      icon: EXAM_TYPE[x.kind].emoji,
      title: examLabel(x, list),
      from: x.from,
      to: x.to,
      tag: x.roughStart ? { label: 'rough', cls: 'bg-call/25 text-call' } : { label: 'confirmed', cls: 'bg-skip/25 text-skip' },
      action: 'Change',
      act: () => router.push('/attendance/setup/semester#exams'),
    });
  }
  for (const l of data.leaves ?? []) {
    if (l.to < today) continue;
    const home = isHome(l);
    rows.push({
      key: l.id,
      tab: home ? 'home' : 'off',
      icon: emojiOf(l.name, home ? '🏠' : '🎒'),
      title: clean(l.name) || (home ? 'Going home' : 'Day off'),
      from: l.from,
      to: l.to,
      action: 'Change',
      act: () => onEdit(l.id),
      extra: { href: `/attendance/leave?trip=${l.id}`, label: 'Analyse' },
    });
  }
  for (const e of data.entries) {
    if (e.to < today || e.kind === 'exam-period') continue;
    const tabOf: Row['tab'] = e.kind === 'vacation' ? 'breaks' : e.kind === 'holiday' ? 'local' : 'other';
    rows.push({
      key: e.id,
      tab: tabOf,
      icon: e.local ? '📌' : e.kind === 'vacation' ? '🏖️' : e.kind === 'holiday' ? '🎉' : '🏫',
      title: e.name || (e.local ? 'Local holiday' : e.kind === 'vacation' ? 'Semester break' : e.kind === 'holiday' ? 'College holiday' : 'Extra working day'),
      from: e.from,
      to: e.to,
      ...(e.roughStart ? { tag: { label: 'rough', cls: 'bg-call/25 text-call' } } : e.local ? { tag: { label: 'local', cls: 'bg-white/15 text-white' } } : {}),
      action: 'Change',
      act: e.kind === 'vacation' ? () => router.push('/attendance/setup/semester#breaks') : () => onEdit(e.id),
    });
  }
  for (const l of data.teacherLeaves ?? []) {
    if (l.to < today) continue;
    const names = l.subjectIds.map((id) => data.subjects.find((s) => s.id === id)).filter((s) => !!s).map((s) => s!.code || s!.name);
    rows.push({
      key: l.id,
      tab: 'teacher',
      icon: '👨‍🏫',
      title: `${l.teacher ?? 'Teacher'} on leave · ${names.join(', ') || '—'}`,
      from: l.from,
      to: l.to,
      tag: { label: 'no class', cls: 'bg-white/15 text-white' },
      action: 'Change',
      act: () => setTeacherDraft({ id: l.id }),
    });
  }
  for (const x of data.duties ?? []) {
    rows.push({
      key: x.id,
      tab: 'duty',
      icon: dutyEmoji(x.name),
      title: x.name,
      from: x.from,
      to: x.to,
      tag: x.credit === 'attended' ? { label: x.to <= today ? 'attended ✓' : 'attended', cls: 'bg-skip/25 text-skip' } : { label: 'leave', cls: 'bg-white/15 text-white' },
      action: 'Change',
      act: () => setDutyDraft({ id: x.id }),
    });
  }
  rows.sort((a, b) => a.from.localeCompare(b.from));
  // Past ones stay in their own tab, so attendance already given can still be changed.
  const coming = rows.filter((r) => r.to >= today);
  const shown = tab === 'all' ? coming : rows.filter((r) => r.tab === tab);
  const meta = TABS.find((t) => t.id === tab)!;
  const count = (t: Tab) => (t === 'all' ? coming.length : rows.filter((r) => r.tab === t).length);

  return (
    <section className="overflow-hidden rounded-[26px] bg-ink p-4 text-white shadow-[0_18px_40px_rgb(11_11_11/0.18)]">
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="tablist" aria-label="Kind of date">
        {TABS.map((t) => {
          const on = tab === t.id;
          const n = count(t.id);
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.id)}
              className={`group flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-black whitespace-nowrap transition-all duration-300 active:scale-95 ${on ? 'bg-white text-ink shadow-[0_8px_20px_rgb(0_0_0/0.25)]' : 'bg-white/8 text-white/75 hover:bg-white/15 hover:text-white'}`}
            >
              <span className="transition-transform duration-500 group-hover:-rotate-12">{t.emoji}</span>
              {t.label}
              {n > 0 && <span className={`rounded-full px-1.5 text-[10px] tabular-nums ${on ? 'bg-ink text-white' : 'bg-white/15'}`}>{n}</span>}
            </button>
          );
        })}
      </div>
      <p key={tab} className="mt-3 text-xs leading-snug text-white/65 animate-rise">
        {meta.does}
      </p>

      {tab === 'home' && <HomeTripPlanner data={data} today={today} onAdd={onAdd} />}

      {shown.length > 0 ? (
        <ul key={`list-${tab}`} className="mt-3 space-y-1.5">
          {shown.map((r, i) => (
            <li key={r.key} style={{ animationDelay: `${i * 45}ms` }} className="flex items-center gap-2 rounded-2xl bg-white/6 p-2.5 animate-rise">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-lg">{r.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm leading-tight font-black [overflow-wrap:anywhere]">{r.title}</span>
                  {r.tag && <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase ${r.tag.cls}`}>{r.tag.label}</span>}
                </span>
                <span className="block text-xs text-white/65">
                  {range(r.from, r.to)}
                  {r.from > today && <span className="text-white/45"> · in {daysTo(today, r.from)} day{daysTo(today, r.from) === 1 ? '' : 's'}</span>}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <button type="button" onClick={r.act} className="rounded-full bg-white px-2.5 py-1 text-[10px] font-black tracking-wider text-ink uppercase transition-transform duration-300 hover:-translate-y-0.5">
                  {r.action}
                  {(r.tab === 'exams' || r.tab === 'breaks') && ' ↗'}
                </button>
                {r.extra && (
                  <Link href={r.extra.href} className="text-[10px] font-bold text-white/60 underline-offset-2 hover:text-white hover:underline">
                    {r.extra.label} →
                  </Link>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        tab !== 'home' && <p className="mt-3 rounded-2xl bg-white/6 p-3 text-xs text-white/60">Nothing here yet.</p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(tab === 'all' || tab === 'exams') && <Pill href="/attendance/setup/semester#exams">📝 Exam dates in Dates &amp; target ↗</Pill>}
        {(tab === 'all' || tab === 'breaks') && <Pill href="/attendance/setup/semester#breaks">🏖️ Breaks in Dates &amp; target ↗</Pill>}
        {(tab === 'all' || tab === 'off') && <Pill onClick={() => onAdd('leave', addDays(today, 1))}>+ Day off / trip</Pill>}
        {(tab === 'all' || tab === 'local') && <Pill onClick={() => onAdd('local', today >= sem.start ? today : sem.start)}>+ Local holiday</Pill>}
        {(tab === 'all' || tab === 'duty') && <Pill onClick={() => setDutyDraft({ from: today >= sem.start ? today : sem.start })}>+ 🎓 Attendance given</Pill>}
        {(tab === 'all' || tab === 'teacher') && <Pill onClick={() => setTeacherDraft({ from: today >= sem.start ? today : sem.start })}>+ 👨‍🏫 Teacher on leave</Pill>}
        {tab === 'all' && <Pill onClick={() => setTab('home')}>🏠 Plan a home trip</Pill>}
      </div>
      {dutyDraft && <DutySheet key={dutyDraft.id ?? 'new'} initial={dutyDraft} onClose={() => setDutyDraft(null)} />}
      {teacherDraft && <TeacherLeaveSheet key={teacherDraft.id ?? 'new'} initial={teacherDraft} onClose={() => setTeacherDraft(null)} />}
    </section>
  );
}

function Pill({ children, href, onClick }: { children: React.ReactNode; href?: string; onClick?: () => void }) {
  const cls = 'rounded-full border border-white/20 px-3 py-1.5 text-[11px] font-bold transition-all duration-300 hover:-translate-y-0.5 hover:border-white/50 hover:bg-white/8';
  return href ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {children}
    </button>
  );
}

/** When to go home (ADR 0050): pick "after Mid-sem 1 / Mid-sem 2 / End-sem" or any dates; Bunty says how long is fine. */
function HomeTripPlanner({ data, today, onAdd }: { data: AppData; today: IsoDate; onAdd: (kind: AddKind, from: IsoDate, options?: AddOptions) => void }) {
  const model = useModel(data, today);
  const all = examList(data);
  const list = all.filter((x) => (x.kind === 'mid' || x.kind === 'end') && x.to >= addDays(today, -1));
  const options: { id: string; label: string; sub: string; from: IsoDate; exam?: StoredEntry; guess?: boolean }[] = list.map((x) => ({
    id: x.id,
    label: `After ${examLabel(x, all)}`,
    sub: `ends ${day(x.to)}${x.roughStart ? ' (rough)' : ''}`,
    from: addDays(x.to, 1),
    exam: x.entry,
  }));
  for (const k of ['mid', 'end'] as const) {
    if (list.some((x) => x.kind === k)) continue;
    const p = afterExams(data, k);
    if (p && compareDates(p.leaveOn.from, today) >= 0) options.push({ id: `guess-${k}`, label: `After ${k === 'mid' ? 'mid-sems' : 'end-sems'}`, sub: `Bunty’s guess: ends ${day(p.end.to)}`, from: p.leaveOn.from, guess: true });
  }
  options.sort((a, b) => a.from.localeCompare(b.from));
  const [pick, setPick] = useState<string | null>(options[0]?.id ?? null);
  const chosen = options.find((o) => o.id === pick) ?? null;
  // A trip already planned for this pick is the one being re-planned: don't count it twice.
  const linked = chosen?.exam ? ((data.leaves ?? []).find((l) => l.afterExam === chosen.exam!.id)?.id ?? null) : null;
  const advice = useMemo(() => (chosen && model.ready ? stayAdvice(model, data, today, chosen.from, linked) : null), [chosen, model, data, today, linked]);
  const name = chosen ? `🏠 Going home ${chosen.label.toLowerCase()}` : '🏠 Going home';

  return (
    <div className="mt-3 space-y-2.5 rounded-[20px] bg-white/8 p-3">
      <p className="text-[10px] font-bold tracking-[.25em] text-white/55 uppercase">When are you going?</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={pick === o.id}
            onClick={() => setPick(o.id)}
            className={`rounded-2xl px-3 py-2 text-left transition-all duration-300 active:scale-95 ${pick === o.id ? 'bg-[#ff6a2b] text-white shadow-[0_8px_22px_rgb(255_106_43/0.35)]' : 'bg-white/8 hover:bg-white/15'}`}
          >
            <span className="block text-xs font-black">{o.label}</span>
            <span className={`block text-[10px] ${pick === o.id ? 'text-white/85' : 'text-white/55'}`}>{o.sub}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => onAdd('leave', addDays(today, 1), { name: '🏠 Going home' })}
          className="rounded-2xl border border-dashed border-white/25 px-3 py-2 text-left transition-colors duration-300 hover:border-white/60"
        >
          <span className="block text-xs font-black">Any dates</span>
          <span className="block text-[10px] text-white/55">pick your own</span>
        </button>
      </div>

      {options.length === 0 && <p className="text-xs text-white/60">Set your mid-sem or end-sem dates in Dates &amp; target, and Bunty plans your trip home around them. Or pick any dates.</p>}

      {chosen && advice && (
        <div key={chosen.id} className="space-y-1.5 animate-rise">
          <Step dot="bg-white" label={`Leave on ${day(chosen.from)}`} sub={chosen.guess ? 'From Bunty’s guess. Set your exam dates for a sure answer.' : 'The day after your last paper.'} />
          {advice.firstClass === null ? (
            <Step dot="bg-skip" label="No classes for 3 weeks after 🎉" sub="Stay as long as you like." />
          ) : (
            <>
              <Step
                dot="bg-skip"
                label={advice.fineUntil ? `Back by ${day(advice.fineUntil)}: totally fine ✓` : advice.firstClass === chosen.from ? `Classes restart right away, on ${day(advice.firstClass)}` : `Back before classes on ${day(advice.firstClass)}: safest`}
                sub={advice.fineUntil ? 'Your target stays safe.' : advice.carefulUntil ? 'Missing even one class day uses your emergency bunks.' : 'Even one class day away is risky right now.'}
              />
              {advice.carefulUntil && advice.carefulUntil !== advice.fineUntil && (
                <Step dot="bg-call" label={`Till ${day(advice.carefulUntil)}: possible, carefully`} sub="It uses your emergency bunks or dips a subject below target for a while." />
              )}
              <Step dot="bg-must" label="After that, attendance gets hard" sub="Bunty will warn you if you save a trip that long." />
            </>
          )}
          <button
            type="button"
            onClick={() => onAdd('leave', chosen.from, { to: advice.fineUntil ?? (advice.firstClass && advice.firstClass > chosen.from ? addDays(advice.firstClass, -1) : chosen.from), name, ...(chosen.exam ? { afterExam: chosen.exam.id } : {}) })}
            className="mt-1 w-full rounded-full bg-white py-2.5 text-xs font-black tracking-wider text-ink uppercase transition-transform duration-300 hover:-translate-y-0.5"
          >
            Plan this trip →
          </button>
        </div>
      )}
    </div>
  );
}

function Step({ dot, label, sub }: { dot: string; label: string; sub: string }) {
  return (
    <div className="flex gap-2.5">
      <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${dot}`} />
      <span className="min-w-0">
        <span className="block text-sm font-black">{label}</span>
        <span className="block text-[11px] text-white/55">{sub}</span>
      </span>
    </div>
  );
}

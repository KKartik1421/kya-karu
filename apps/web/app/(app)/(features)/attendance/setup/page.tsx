'use client';

import Link from 'next/link';
import { getFeature } from '@kyakaru/core';
import { workingDaysSummary } from '@kyakaru/core/calendar';
import { Button, Eyebrow, PageHeader } from '@/components/ui';
import { askFirst } from '@/components/ask-first';
import { allEntries, calendarRules, localToday } from '@/lib/model';
import { sampleData } from '@/lib/sample';
import { EMPTY_DATA, isActiveSlot, replaceData, useAppData, useHydrated } from '@/lib/store';

export default function SetupHub() {
  const data = useAppData();
  const hydrated = useHydrated();
  const bunty = getFeature('attendance').guide;
  const rules = calendarRules(data);
  const days = rules ? workingDaysSummary(rules, allEntries(data), localToday()) : null;

  const steps = [
    {
      href: '/attendance/setup/semester',
      title: 'Dates & target',
      done: !!data.semester,
      detail: data.semester ? `${data.semester.name} · min ${data.semester.minPercent}%` : 'Semester dates, exam dates (rough is fine) and your target',
      emoji: '🗓️',
    },
    {
      href: '/attendance/setup/subjects',
      title: 'Subjects',
      done: data.subjects.length > 0,
      detail: data.subjects.length ? `${data.subjects.length} subject${data.subjects.length === 1 ? '' : 's'}` : 'What you study this semester',
      emoji: '📚',
    },
    {
      href: '/attendance/setup/timetable',
      title: 'Timetable',
      done: data.slots.length > 0,
      detail: data.slots.length ? `${data.slots.filter((s) => isActiveSlot(s, localToday())).length} classes a week · ${data.periods.filter((p) => !p.isBreak).length} periods a day` : 'Period timings and your weekly classes',
      emoji: '⏰',
    },
    {
      href: '/attendance/setup/calendar',
      title: 'Holidays & exams',
      done: !!rules,
      detail: days ? `${days.total} working days · ${days.left} left` : 'Holidays, home trips, days off. Your exams and breaks show here too',
      emoji: '🪔',
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;

  return (
    <main className="stagger space-y-6">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader back={doneCount === 0 ? '/home' : '/attendance'} eyebrow={`Set up · with ${bunty.name}`} title={<>Your<br />semester</>} action={<Progress done={hydrated ? doneCount : 0} total={steps.length} />} />
      </div>

      <ol className="space-y-3">
        {steps.map((s, i) => (
          <li key={s.href} style={{ '--i': i + 1 } as React.CSSProperties}>
            <Link
              href={s.href}
              className="group flex items-center gap-4 rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)] transition-all duration-500 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgb(11_11_11/0.08)] active:scale-[.99]"
            >
              <span
                className={`grid size-12 shrink-0 place-items-center rounded-2xl text-2xl transition-transform duration-500 group-hover:-rotate-6 ${
                  hydrated && s.done ? 'bg-indigo/10' : 'bg-ink/5'
                }`}
              >
                {s.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-[10px] font-bold tracking-[.2em] text-mute">0{i + 1}</span>
                  <span className="text-lg font-black uppercase [font-stretch:115%]">{s.title}</span>
                </span>
                <span className="block line-clamp-2 leading-tight text-xs text-mute">{hydrated ? s.detail : '…'}</span>
              </span>
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-black transition-all ${
                  hydrated && s.done ? 'bg-indigo text-white animate-pop' : 'bg-ink/5 text-mute group-hover:translate-x-0.5'
                }`}
              >
                {hydrated && s.done ? '✓' : '→'}
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <Link
        href="/attendance/setup/photo"
        style={{ '--i': 5 } as React.CSSProperties}
        className="group flex items-center gap-3 rounded-[24px] bg-indigo p-4 text-white shadow-[0_14px_34px_rgb(91_61_245/0.3)] transition-all duration-500 hover:-translate-y-0.5"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl transition-transform group-hover:scale-110 group-hover:-rotate-6">📷</span>
        <span className="min-w-0 flex-1">
          <span className="block font-black">Got a photo or file of your timetable?</span>
          <span className="block text-xs text-white/70">Photo, PDF, Excel, Word or CSV. {bunty.name} reads it and fills in subjects and classes. You check every row before saving.</span>
        </span>
        <span className="text-xl transition-transform group-hover:translate-x-1">→</span>
      </Link>

      <div style={{ '--i': 6 } as React.CSSProperties} className="space-y-2">
        {hydrated && allDone && (
          <Link href="/attendance" className="block">
            <Button variant="accent" className="w-full">
              Go to today →
            </Button>
          </Link>
        )}
        <Eyebrow className="pt-2 text-center">Just looking around?</Eyebrow>
        <div className="flex gap-2">
          <Button variant="soft" className="flex-1" onClick={() => replaceData(sampleData(localToday()))}>
            Fill sample data
          </Button>
          <Button
            variant="ghost"
            className="flex-1"
            onClick={async () => (await askFirst('Delete your semester, subjects, timetable, holidays and marks on this device?', 'Yes, start over')) && replaceData(EMPTY_DATA)}
          >
            Start over
          </Button>
        </div>
      </div>
    </main>
  );
}

function Progress({ done, total }: { done: number; total: number }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid size-16 shrink-0 place-items-center">
      <svg viewBox="0 0 60 60" className="absolute inset-0 -rotate-90">
        <circle cx="30" cy="30" r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-ink/10" />
        <circle
          cx="30"
          cy="30"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          className="text-indigo transition-[stroke-dashoffset] duration-1000 ease-[cubic-bezier(.16,1,.3,1)]"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - done / total)}
        />
      </svg>
      <span className="text-sm font-black tabular-nums">
        {done}/{total}
      </span>
    </div>
  );
}

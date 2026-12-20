'use client';

/**
 * Add to Google / Apple / Outlook calendar (spec §4.10, ADR 0031). A .ics file made on the
 * phone from the same data as Today: classes, days off, exams, trip and booking reminders.
 * Nothing leaves the device unless the student shares the file. A live link that updates by
 * itself needs sign-in and sync, so it comes later.
 */
import { useMemo, useState } from 'react';
import { Button, PageHeader, Segmented, Toggle } from '@/components/ui';
import { buntyPrefs } from '@/lib/bunty';
import { buntySay } from '@/lib/bunty-bus';
import { reminderPrefs } from '@/lib/reminders';
import { DEFAULT_EXPORT, calendarEvents, calendarFile, eventsFingerprint, exportIsStale, type ExportOptions } from '@/lib/calendar-export';
import { localToday, useModel } from '@/lib/model';
import { updateData, useAppData, useHydrated } from '@/lib/store';

type App = 'google' | 'iphone' | 'outlook';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

const STEPS: Record<App, { label: string; steps: string[] }> = {
  google: {
    label: 'Google',
    steps: [
      'Tap “Download calendar file” below.',
      'On a computer (or “Desktop site” in your phone’s browser), open calendar.google.com.',
      'Settings ⚙️ → Add calendar → Create new calendar, name it “KYA KARU”. A separate calendar keeps your own events safe.',
      'Settings → Import & export → Import: choose the file and the “KYA KARU” calendar → Import.',
      'It shows on your phone’s Google Calendar app in a minute. Changed your timetable? Delete the “KYA KARU” calendar and import the new file.',
    ],
  },
  iphone: {
    label: 'iPhone',
    steps: [
      'Open KYA KARU in Safari and tap “Download calendar file” (or Share → Calendar).',
      'Tap the downloaded file, then “Add All”.',
      'Pick a calendar, or make a new one called “KYA KARU” first so it’s easy to remove later.',
    ],
  },
  outlook: {
    label: 'Outlook',
    steps: [
      'Tap “Download calendar file”.',
      'In Outlook on the web: Calendar → Add calendar → Upload from file.',
      'Choose the file and a calendar (make a new “KYA KARU” one), then Import.',
    ],
  },
};

const REMIND: { value: number | -1; label: string }[] = [
  { value: -1, label: 'Off' },
  { value: 5, label: '5 min' },
  { value: 10, label: '10 min' },
  { value: 15, label: '15 min' },
];

export default function CalendarExportPage() {
  const data = useAppData();
  const hydrated = useHydrated();
  const today = localToday();
  const model = useModel(data, today);
  const [options, setOptions] = useState<ExportOptions>(data.calendarExport?.options ?? DEFAULT_EXPORT);
  const [app, setApp] = useState<App>('google');
  const built = useMemo(() => (hydrated && model.ready ? calendarEvents(data, model, today, options) : null), [hydrated, data, model, today, options]);
  if (!hydrated) return null;

  const en = buntyPrefs(data).lang === 'english';
  const set = (patch: Partial<ExportOptions>) => setOptions((o) => ({ ...o, ...patch }));
  const last = data.calendarExport;
  const fingerprint = built ? eventsFingerprint(built.events) : '';
  const stale = exportIsStale(data, model);
  const file = () => new File([calendarFile(`KYA KARU · ${data.semester?.name ?? 'classes'}`, built!.events)], 'kyakaru-calendar.ics', { type: 'text/calendar' });
  const remember = () => {
    updateData((d) => ({ ...d, calendarExport: { at: today, fingerprint, options } }));
    buntySay({
      tone: 'cheer',
      title: en ? 'Calendar file ready 📆' : 'Calendar file ready 📆',
      text: en ? 'Add it to your calendar app (steps below). If your timetable changes, I’ll remind you to add it again.' : 'Ab apne calendar app mein daal de (steps neeche). Timetable badla toh main yaad dila dunga.',
    });
  };
  const download = () => {
    const url = URL.createObjectURL(file());
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kyakaru-calendar.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    remember();
  };
  const canShare = typeof navigator !== 'undefined' && 'canShare' in navigator && built !== null && navigator.canShare({ files: [file()] });
  const share = async () => {
    try {
      await navigator.share({ files: [file()], title: 'KYA KARU calendar' });
      remember();
    } catch {
      /* cancelled */
    }
  };
  const s = built?.summary;
  const total = built?.events.length ?? 0;

  return (
    <main className="stagger space-y-5">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader
          back="/attendance"
          eyebrow="Attendance · with Bunty"
          title={
            <>
              Add to your
              <br />
              calendar
            </>
          }
          action={<span className="mb-1 text-5xl animate-bob">📆</span>}
        />
      </div>

      {!built || !s ? (
        <p style={{ '--i': 1 } as React.CSSProperties} className="rounded-[24px] border-2 border-dashed border-ink/15 p-8 text-center text-sm text-mute">
          Set up your semester and timetable first, then your classes can go in your calendar.
        </p>
      ) : (
        <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0">
          <div className="space-y-5">
            <section style={{ '--i': 1 } as React.CSSProperties} className="relative overflow-hidden rounded-[28px] bg-ink p-5 text-white shadow-[0_20px_50px_rgb(11_11_11/0.25)]">
              <div className="pointer-events-none absolute -top-14 -right-10 size-44 rounded-full bg-indigo/50 blur-3xl animate-[pulse_6s_ease-in-out_infinite]" />
              <p className="relative text-[10px] font-bold tracking-[.3em] text-white/50 uppercase">Google · Apple · Outlook</p>
              <p key={total} className="relative mt-2 text-[56px] leading-[.85] font-black tabular-nums text-[#a99bff] [font-stretch:110%] animate-pop">
                {total}
              </p>
              <p className="relative mt-1 text-sm text-white/70">
                events{s.until ? `, from today to ${short(s.until)}` : ''}
              </p>
              <div className="relative mt-4 flex flex-wrap gap-2 text-[12px]">
                {options.classes && <span className="rounded-full bg-white/10 px-3 py-1.5">📚 {s.classes} classes</span>}
                {options.daysOff && <span className="rounded-full bg-white/10 px-3 py-1.5">🪔 {s.daysOff} days off</span>}
                {options.exams && s.exams > 0 && <span className="rounded-full bg-white/10 px-3 py-1.5">📝 {s.exams} {s.exams === 1 ? 'exam period' : 'exam periods'}</span>}
                {s.reminders > 0 && <span className="rounded-full bg-white/10 px-3 py-1.5">🔔 {s.reminders} reminders</span>}
              </div>
              {last && (
                <p className={`relative mt-4 rounded-2xl p-3 text-[13px] ${stale ? 'bg-call text-ink' : 'bg-white/10 text-white/80'}`}>
                  {stale
                    ? en
                      ? `⚠️ Your classes or holidays changed since you added the calendar on ${short(last.at)}. Add the new file so your calendar matches.`
                      : `⚠️ ${short(last.at)} ke baad timetable ya chhuttiyan badli hain. Naya file daal de taaki calendar sahi rahe.`
                    : en
                      ? `✓ Added on ${short(last.at)}, still up to date.`
                      : `✓ ${short(last.at)} ko daala tha, abhi bhi sahi hai.`}
                </p>
              )}
            </section>

            <section style={{ '--i': 2 } as React.CSSProperties} className="space-y-1 rounded-[24px] bg-bone-2 p-2 shadow-[0_1px_0_var(--color-line)]">
              {(
                [
                  ['classes', '📚', 'Classes', 'Every class from today, with room'],
                  ['daysOff', '🪔', 'Holidays & breaks', 'Government, college and local holidays'],
                  ['exams', '📝', 'Exams', 'Exam weeks, and Bunty’s likely end-sem dates'],
                  ['trips', '🎫', 'Trips & ticket booking', 'Your leave trips, booking-open and Tatkal reminders'],
                  ['evening', '📝', 'Evening reminder', `“Mark today’s classes” at ${reminderPrefs(data).time} on class days`],
                ] as const
              ).map(([key, emoji, title, sub]) => (
                <div key={key} className="flex items-center gap-3 rounded-[18px] p-3 transition-colors hover:bg-white/50">
                  <span className="text-xl" aria-hidden>
                    {emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{title}</span>
                    <span className="block text-xs text-mute">{sub}</span>
                  </span>
                  <Toggle checked={!!options[key]} onChange={(v) => set({ [key]: v })} label={title} />
                </div>
              ))}
              {options.classes && (
                <div className="p-3">
                  <p className="mb-2 text-[10px] font-bold tracking-[.25em] text-mute uppercase">🔔 Remind me before each class</p>
                  <Segmented size="sm" label="Reminder before class" value={options.remindBefore ?? -1} options={REMIND} onChange={(v) => set({ remindBefore: v === -1 ? null : v })} />
                </div>
              )}
            </section>

            <section style={{ '--i': 3 } as React.CSSProperties} className="space-y-2">
              <Button variant="accent" className="w-full" disabled={total === 0} onClick={download}>
                ⬇️ Download calendar file
              </Button>
              {canShare && (
                <Button variant="soft" className="w-full" disabled={total === 0} onClick={() => void share()}>
                  📤 Share to calendar app
                </Button>
              )}
              <p className="text-center text-[11px] text-mute">Made on your phone. Nothing is uploaded.</p>
            </section>
          </div>

          <section style={{ '--i': 4 } as React.CSSProperties} className="space-y-3 rounded-[24px] bg-bone-2 p-5 shadow-[0_1px_0_var(--color-line)]">
            <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">How to add it</p>
            <Segmented size="sm" label="Calendar app" value={app} onChange={setApp} options={(Object.keys(STEPS) as App[]).map((k) => ({ value: k, label: STEPS[k].label }))} />
            <ol key={app} className="space-y-2.5">
              {STEPS[app].steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm animate-rise" style={{ animationDelay: `${i * 60}ms` }}>
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo text-[11px] font-black text-white">{i + 1}</span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
            <p className="rounded-2xl bg-white/60 p-3 text-xs text-mute">
              This adds a copy. When your timetable or holidays change, KYA KARU tells you and you add the new file. A link that updates by itself comes once sign-in arrives.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}

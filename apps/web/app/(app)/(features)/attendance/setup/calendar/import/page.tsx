'use client';

/**
 * College academic calendar upload (ADR 0030). Same ways in as the timetable: a photo, an
 * Excel / Word / CSV / PDF file or pasted text, all read on the phone for free (an AI only
 * steps in for a photo the phone can't read, ADR 0063). Nothing is saved until the student checks the list.
 * Government holidays are already built in (ADR 0016); this adds what's special to the college.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { WEEKDAY_NAMES, addDays, toDayNumber, weekdayOf, type CalendarEntryKind, type IsoDate, type Weekday } from '@kyakaru/core/calendar';
import { AiKeySheet } from '@/components/ai-key-sheet';
import { Button, Field, PageHeader, Segmented, Sheet, Toggle, inputClass } from '@/components/ui';
import { countFreePhoto, freePhotosUsed, keyComesFirst, ownKeyForRequest } from '@/lib/ai-key';
import { buntySay } from '@/lib/bunty-bus';
import { calendarFromAi, calendarFromRows, calendarFromText, markSaved, type CalendarDraft, type DraftEntry, type SemesterWindow } from '@/lib/college-calendar';
import { ACCEPT, importFile } from '@/lib/photo/files';
import { readOnPhone } from '@/lib/photo/ocr';
import { KEY_HELPS, READ_ERROR } from '@/lib/photo/messages';
import type { ExtractedCalendar, PhotoError } from '@/lib/photo/schema';
import { useSharedHandoff } from '@/lib/shared-file';
import { newId, updateData, useAppData, useHydrated, type AppData, type StoredEntry } from '@/lib/store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const day = (d: IsoDate) => `${WEEKDAY_NAMES[weekdayOf(d)]!.slice(0, 3)}, ${short(d)}`;
const range = (a: IsoDate, b: IsoDate) => (a === b ? day(a) : `${short(a)} – ${short(b)}`);

const KIND: Record<CalendarEntryKind, { label: string; chip: string; emoji: string }> = {
  holiday: { label: 'Holiday', chip: 'bg-indigo text-white', emoji: '🪔' },
  vacation: { label: 'Vacation', chip: 'bg-[#a99bff] text-ink', emoji: '🏖️' },
  'exam-period': { label: 'Exams', chip: 'bg-ink text-white', emoji: '📝' },
  'working-day': { label: 'Working day', chip: 'bg-white text-ink ring-2 ring-indigo', emoji: '📚' },
};

/** A made-up calendar inside the student's semester, to try the screen without a real one. */
function sampleText(sem: SemesterWindow): string {
  const dmy = (d: IsoDate) => d.split('-').reverse().join('/');
  const dm = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
  const on = (k: number, weekday?: number) => {
    let d = addDays(sem.start, k);
    while (weekday !== undefined && weekdayOf(d) !== weekday) d = addDays(d, 1);
    return d;
  };
  const midFrom = on(50, 1);
  const fest = on(70, 3);
  const sat = on(35, 6);
  return `ACADEMIC CALENDAR (sample)
${dmy(sem.start)}  Commencement of classes
${dmy(on(20, 2))}  Foundation Day holiday
Mid-sem exams ${dm(midFrom)} to ${dm(addDays(midFrom, 5))}
${dm(sat)}: working Saturday, will follow Monday's timetable
${dmy(on(60))} Fee payment last date
Annual fest ${dm(fest)} to ${dm(addDays(fest, 2))}, no classes
${dmy(sem.end)}  Last teaching day`;
}

export default function CalendarImportPage() {
  const data = useAppData();
  const hydrated = useHydrated();
  if (!hydrated) return null;
  if (!data.semester) {
    return (
      <main className="stagger space-y-5">
        <div style={{ '--i': 0 } as React.CSSProperties}>
          <PageHeader back="/attendance/setup/calendar" eyebrow="Holidays & exams" title={<>College<br />calendar</>} />
        </div>
        <Link href="/attendance/setup/semester" className="block rounded-[24px] border-2 border-dashed border-ink/15 p-8 text-center font-bold hover:border-indigo">
          Set your semester dates first →
        </Link>
      </main>
    );
  }
  return <Importer data={data} />;
}

function Importer({ data }: { data: AppData }) {
  const router = useRouter();
  const sem = data.semester!;
  const window: SemesterWindow = { start: sem.start, end: sem.lastTeachingDay };
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyOpen, setKeyOpen] = useState(false);
  const [draft, setDraft] = useState<CalendarDraft | null>(null);
  const [from, setFrom] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [useDates, setUseDates] = useState(true);
  const [editing, setEditing] = useState<number | null>(null);
  const file = useRef<HTMLInputElement>(null);
  /** The photo the free reader read, in case the student wants an AI to try it instead. */
  const [lastPhoto, setLastPhoto] = useState<File | null>(null);

  const show = (d: CalendarDraft, how: string, aiNote = '') => {
    const checked = markSaved(d, data.entries, window);
    if (checked.entries.length === 0 && !checked.semesterStart && !checked.lastTeachingDay) {
      setError('I couldn’t find any dates in that. Check it, or try another way.');
      return;
    }
    setDraft(checked);
    setFrom(how);
    setNote(aiNote || null);
    setError(null);
  };

  const pick = async (f: File, ai = false) => {
    setBusy(true);
    setError(null);
    try {
      const got = await importFile(f, 'calendar');
      if (got.kind === 'error') return setError(READ_ERROR[got.error] ?? 'I couldn’t open that file.');
      if (got.kind === 'table') return show(calendarFromRows(got.rows, window), `your ${got.source} file, read on your phone (no AI)`);
      if (!ai && !keyComesFirst()) {
        const found = calendarFromRows((await readOnPhone(got.canvas)) ?? [], window);
        if (found.entries.length > 1) {
          show(found, `the ${got.source}, read free on your phone`);
          return setLastPhoto(f);
        }
      }
      setLastPhoto(null);
      if (!navigator.onLine) return setError(READ_ERROR.offline ?? 'No internet.');
      const res = await fetch('/api/timetable-photo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ doc: 'calendar', image: got.data, mediaType: 'image/jpeg', own: ownKeyForRequest(), freeUsed: freePhotosUsed() }),
      });
      const body = (await res.json().catch(() => ({ error: 'failed' }))) as Partial<ExtractedCalendar> & { error?: PhotoError; reader?: string };
      if (!res.ok || body.error) {
        const e = body.error ?? 'failed';
        setError(READ_ERROR[e] ?? 'Something went wrong. Try again in a minute.');
        if (KEY_HELPS.has(e)) setKeyOpen(true);
        return;
      }
      if (body.reader === 'kyakaru' || body.reader === 'kyakaru-free') countFreePhoto();
      show(calendarFromAi({ readable: true, note: '', semesterStart: '', lastTeachingDay: '', entries: [], ...body } as ExtractedCalendar, window), 'the photo, read with AI', body.note ?? '');
    } catch {
      setError('Something went wrong. Try again in a minute.');
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  };

  const setEntry = (i: number, e: DraftEntry | null) =>
    setDraft((d) => (d ? { ...d, entries: e ? d.entries.map((x, j) => (j === i ? e : x)) : d.entries.filter((_, j) => j !== i) } : d));

  const chosen = draft?.entries.filter((e) => e.include) ?? [];
  const newStart = draft?.semesterStart && draft.semesterStart !== sem.start ? draft.semesterStart : undefined;
  const newEnd = draft?.lastTeachingDay && draft.lastTeachingDay !== sem.lastTeachingDay ? draft.lastTeachingDay : undefined;
  const datesChange = !!(newStart || newEnd) && useDates;

  const save = () => {
    const add: StoredEntry[] = chosen.map((e) => ({
      id: newId('cal'),
      kind: e.kind,
      name: e.name,
      from: e.from,
      to: e.to,
      source: 'college',
      ...(e.kind === 'working-day' && e.followsWeekday !== undefined ? { followsWeekday: e.followsWeekday } : {}),
    }));
    updateData((d) => {
      const { endGuess: _drop, ...rest } = d.semester!;
      const semester = datesChange ? { ...(newEnd ? rest : d.semester!), ...(newStart ? { start: newStart } : {}), ...(newEnd ? { lastTeachingDay: newEnd } : {}) } : d.semester;
      return { ...d, semester, entries: [...d.entries, ...add] };
    });
    buntySay({
      tone: 'cheer',
      title: 'College calendar added 📅',
      text: `${add.length} date${add.length === 1 ? '' : 's'} saved${datesChange ? ' and semester dates updated' : ''}. Your working days and safe bunks now follow your college.`,
    });
    router.push('/attendance/setup/calendar');
  };

  // Shared from WhatsApp / Gallery / Files (ADR 0034): read it like a picked file.
  useSharedHandoff((s) => {
    if (s.file) void pick(s.file);
    else if (s.text) setPaste(s.text);
  });

  return (
    <main className="stagger space-y-5 pb-24">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader
          back="/attendance/setup/calendar"
          eyebrow="Holidays & exams"
          title={
            <>
              College
              <br />
              calendar
            </>
          }
          action={<span className="mb-1 text-5xl animate-bob">📅</span>}
        />
      </div>

      {!draft ? (
        <>
          <section style={{ '--i': 1 } as React.CSSProperties} className="relative overflow-hidden rounded-[28px] bg-ink p-5 text-white">
            <div className="pointer-events-none absolute -right-12 -bottom-16 size-44 rounded-full bg-indigo/50 blur-3xl" />
            <p className="relative text-sm text-white/80">
              🏛️ <b className="text-white">Government holidays are already in.</b> Add your college’s academic calendar for the rest: exam weeks, breaks, fests and working Saturdays. Bunty reads it and you check every date before anything is saved.
            </p>
          </section>

          <section style={{ '--i': 2 } as React.CSSProperties} className="space-y-3 rounded-[24px] border border-dashed border-indigo/40 bg-indigo/5 p-4">
            <Button variant="accent" className="w-full" disabled={busy} onClick={() => file.current?.click()}>
              {busy ? 'Bunty is reading…' : '📷 Photo, PDF, Excel or Word'}
            </Button>
            <input ref={file} type="file" accept={ACCEPT} className="hidden" onChange={(e) => e.target.files?.[0] && void pick(e.target.files[0])} />
            <p className="text-center text-[11px] text-mute">Everything is read on your phone for free. Only a photo it can’t read goes to an AI.</p>
            <div className="flex items-center gap-3 text-[10px] font-bold tracking-[.3em] text-mute uppercase">
              <span className="h-px flex-1 bg-line" /> or paste it <span className="h-px flex-1 bg-line" />
            </div>
            <textarea
              aria-label="Paste your college calendar"
              className={`${inputClass} h-36 resize-none py-3 text-[13px] leading-relaxed`}
              placeholder={'15/08 Independence Day\n20-24 Oct Diwali break\nMid-sem exams 14 Sep to 19 Sep'}
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
            />
            <div className="flex gap-2">
              <Button variant="ink" className="flex-1" disabled={!paste.trim()} onClick={() => show(calendarFromText(paste, window), 'the text you pasted (no AI)')}>
                Read it
              </Button>
              <Button variant="soft" onClick={() => setPaste(sampleText(window))}>
                Try a sample
              </Button>
            </div>
          </section>
          {error && <p className="rounded-2xl bg-must/10 p-3 text-sm text-must animate-rise">{error}</p>}
          <p style={{ '--i': 3 } as React.CSSProperties} className="text-xs text-mute">
            No calendar? Tap days on the calendar screen instead, or tell Bunty: “25 ko local holiday hai”, “mid sem 14 se 19 sep”.
          </p>
        </>
      ) : (
        <>
          <section className="rounded-[24px] bg-ink p-5 text-white animate-rise">
            <p className="text-[10px] font-bold tracking-[.3em] text-white/50 uppercase">Check it</p>
            <p className="mt-1 text-2xl font-black uppercase [font-stretch:120%]">
              {draft.entries.length} date{draft.entries.length === 1 ? '' : 's'} found
            </p>
            <p className="mt-1 text-sm text-white/70">From {from}. Switch off anything that isn’t right, tap ✎ to fix it.</p>
            {note && <p className="mt-3 rounded-2xl bg-white/10 p-3 text-[13px]">🐓 {note}</p>}
            {lastPhoto && !busy && (
              <button onClick={() => void pick(lastPhoto, true)} className="mt-3 text-xs font-bold underline underline-offset-4">
                ✨ Lots wrong? Read it with AI
              </button>
            )}
          </section>

          {(newStart || newEnd) && (
            <section className="flex items-start gap-3 rounded-[22px] bg-indigo/10 p-4 animate-rise">
              <div className="flex-1 text-sm">
                <p className="font-black">Semester dates from the calendar</p>
                {newStart && (
                  <p className="mt-1">
                    Classes start <s className="text-mute">{day(sem.start)}</s> → <b>{day(newStart)}</b>
                  </p>
                )}
                {newEnd && (
                  <p className="mt-0.5">
                    Last class <s className="text-mute">{sem.endGuess ? `~${day(sem.lastTeachingDay)}` : day(sem.lastTeachingDay)}</s> → <b>{day(newEnd)}</b>
                  </p>
                )}
              </div>
              <Toggle checked={useDates} onChange={setUseDates} label="Update semester dates" />
            </section>
          )}

          <ul className="space-y-2">
            {draft.entries.map((e, i) => (
              <li
                key={`${i}-${e.from}-${e.name}`}
                className={`flex items-center gap-3 rounded-[20px] p-3.5 shadow-[0_1px_0_var(--color-line)] transition-all animate-rise ${e.include ? 'bg-bone-2' : 'bg-bone-2/50 opacity-60'}`}
                style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
              >
                <span className="text-xl" aria-hidden>
                  {KIND[e.kind].emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 leading-tight font-bold">{e.name}</p>
                  <p className="text-xs text-mute">
                    <span className={`mr-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${KIND[e.kind].chip}`}>{KIND[e.kind].label}</span>
                    {range(e.from, e.to)}
                    {e.from !== e.to && ` · ${toDayNumber(e.to) - toDayNumber(e.from) + 1} days`}
                  </p>
                  {e.why && <p className="mt-0.5 text-[11px] font-semibold text-mute">{e.why === 'saved' ? 'Already in your calendar' : e.why === 'outside' ? 'Outside this semester' : 'Looks like an event, not a day off. Switch on if there are no classes.'}</p>}
                </div>
                <button type="button" aria-label={`Fix ${e.name}`} onClick={() => setEditing(i)} className="grid size-9 shrink-0 place-items-center rounded-full bg-white/70 text-mute transition-transform hover:rotate-12 hover:text-ink">
                  ✎
                </button>
                <Toggle checked={e.include} onChange={(v) => setEntry(i, { ...e, include: v })} label={`Add ${e.name}`} />
              </li>
            ))}
          </ul>

          <Button variant="ghost" className="w-full" onClick={() => setDraft(null)}>
            ↺ Start again
          </Button>

          <div className="fixed inset-x-0 bottom-[84px] z-30 px-5 lg:bottom-6 lg:left-auto lg:w-[420px]">
            <Button variant="accent" className="w-full shadow-[0_14px_34px_rgb(91_61_245/0.35)]" disabled={chosen.length === 0 && !datesChange} onClick={save}>
              {chosen.length ? `Add ${chosen.length} date${chosen.length === 1 ? '' : 's'}` : 'Update semester dates'}
            </Button>
          </div>
        </>
      )}

      {editing !== null && draft?.entries[editing] && (
        <EntryFix
          entry={draft.entries[editing]!}
          onClose={() => setEditing(null)}
          onSave={(e) => {
            setEntry(editing, e);
            setEditing(null);
          }}
          onRemove={() => {
            setEntry(editing, null);
            setEditing(null);
          }}
        />
      )}
      {keyOpen && <AiKeySheet onClose={() => setKeyOpen(false)} />}
    </main>
  );
}

function EntryFix({ entry, onClose, onSave, onRemove }: { entry: DraftEntry; onClose: () => void; onSave: (e: DraftEntry) => void; onRemove: () => void }) {
  const [e, setE] = useState<DraftEntry>(entry);
  const ok = e.from && e.to && e.to >= e.from;
  return (
    <Sheet
      open
      onClose={onClose}
      title="Fix this date"
      footer={
        <>
          <Button variant="danger" onClick={onRemove}>
            Remove
          </Button>
          <Button variant="accent" className="flex-1" disabled={!ok} onClick={() => onSave({ ...e, include: true })}>
            Done
          </Button>
        </>
      }
    >
      <Field label="What is it">
        {() => (
          <Segmented<CalendarEntryKind>
            label="Type"
            size="sm"
            value={e.kind}
            onChange={(kind) => setE({ ...e, kind })}
            options={[
              { value: 'holiday', label: 'Holiday' },
              { value: 'exam-period', label: 'Exams' },
              { value: 'vacation', label: 'Vacation' },
              { value: 'working-day', label: 'Working' },
            ]}
          />
        )}
      </Field>
      <Field label="Name">{(id) => <input id={id} className={inputClass} value={e.name} onChange={(x) => setE({ ...e, name: x.target.value })} />}</Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="From">{(id) => <input id={id} type="date" className={inputClass} value={e.from} onChange={(x) => x.target.value && setE({ ...e, from: x.target.value, to: x.target.value > e.to ? x.target.value : e.to })} />}</Field>
        <Field label="To">{(id) => <input id={id} type="date" className={inputClass} value={e.to} min={e.from} onChange={(x) => x.target.value && setE({ ...e, to: x.target.value })} />}</Field>
      </div>
      {e.kind === 'working-day' && (
        <Field label="Which timetable runs that day">
          {() => (
            <Segmented<Weekday | -1>
              label="Timetable"
              size="sm"
              value={e.followsWeekday ?? -1}
              options={[{ value: -1, label: 'Own' }, ...([1, 2, 3, 4, 5, 6] as Weekday[]).map((d) => ({ value: d, label: WEEKDAY_NAMES[d].slice(0, 3) }))]}
              onChange={(v) => {
                const { followsWeekday: _old, ...rest } = e;
                setE(v === -1 ? rest : { ...rest, followsWeekday: v as Weekday });
              }}
            />
          )}
        </Field>
      )}
    </Sheet>
  );
}


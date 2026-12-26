'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { WEEKDAY_NAMES, addDays, to12h, type Weekday } from '@kyakaru/core/calendar';
import { AiKeySheet } from '@/components/ai-key-sheet';
import { Button, Card, PageHeader, inputClass } from '@/components/ui';
import { countFreePhoto, freePhotosUsed, keyComesFirst, maskKey, ownKeyForRequest, useSavedKey } from '@/lib/ai-key';
import { buntySay } from '@/lib/bunty-bus';
import { localToday } from '@/lib/model';
import { draftIssues, mergeTimetable, planSave, toDraft, type Draft, type DraftClass, type DraftSubject, type RowIssue } from '@/lib/photo/convert';
import { DEMO_RESULT, demoPhoto } from '@/lib/photo/demo';
import { ACCEPT, importFile, type ImportError } from '@/lib/photo/files';
import { isUnknownTime, tableToTimetable, tidyPhotoRows } from '@/lib/photo/grid';
import { readOnPhone } from '@/lib/photo/ocr';
import { providerById } from '@/lib/photo/providers';
import { useSharedHandoff } from '@/lib/shared-file';
import type { ExtractedTimetable, PhotoError, PhotoReader } from '@/lib/photo/schema';
import { newId, updateData, useAppData, useHydrated, type SubjectType } from '@/lib/store';

const DAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6];
const short = (d: Weekday) => WEEKDAY_NAMES[d].slice(0, 3);

type AnyError = PhotoError | ImportError;

const ERRORS: Record<AnyError, { title: string; text: string }> = {
  'not-configured': {
    title: 'That photo is too hard for the free reader',
    text: 'Try a straighter, brighter photo with the whole table in frame. Or add your own AI key (Gemini’s is free, and I’ll show you how), upload Excel, Word, PDF or CSV, or type it in.',
  },
  'own-key-bad': { title: 'Your AI key didn’t work', text: 'Check you copied the whole key, and that it’s for the AI you picked. You can change it below.' },
  'own-key-credit': { title: 'Your AI key is out of credit', text: 'Top up that account, use a free Gemini key instead, or type the timetable in.' },
  busy: { title: 'The AI is busy right now', text: 'Too many photos at once. Try again in a minute.' },
  'too-big': { title: 'That photo is too big', text: 'Try a screenshot or a smaller photo.' },
  'bad-image': { title: 'I couldn’t open that picture', text: 'Use a JPG, PNG or WebP photo or screenshot of your timetable.' },
  unsupported: { title: 'I can’t read that kind of file', text: 'Use a photo, screenshot, PDF, Excel (.xlsx), Word (.docx) or CSV file.' },
  'old-excel': { title: 'That’s an old Excel file (.xls)', text: 'Open it in Excel or Google Sheets and save it as .xlsx or CSV, then upload that.' },
  'no-table': { title: 'I couldn’t find a timetable in that file', text: 'I look for days (Mon, Tue…) and class times (9:00–9:50). Check it’s the right file, or type it in.' },
  broken: { title: 'I couldn’t open that file', text: 'It may be damaged or password-protected. Try exporting it again.' },
  unreadable: { title: 'I couldn’t read a timetable in that', text: 'Try a straighter, brighter photo with the whole table in frame. No glare, no fingers 🙏' },
  refused: { title: 'I couldn’t read that one', text: 'Try a different photo of the timetable, or type it in.' },
  failed: { title: 'Something went wrong on my side', text: 'Try again in a minute. Your photo was not saved.' },
  offline: { title: 'No internet right now 📴', text: 'The free reader couldn’t make that photo out, or isn’t saved on this phone yet. Excel, Word, PDF, CSV and typing it in all work offline.' },
};

const ISSUE: Record<RowIssue, string> = {
  'bad-time': 'Check the time (HH:MM)',
  'end-before-start': 'Ends before it starts',
  clash: 'Clashes with another class',
};

type Stage = { kind: 'pick' } | { kind: 'reading'; what: string } | { kind: 'error'; error: AnyError } | { kind: 'review'; demo: boolean; from: string; by: string };

const READ_BY: Record<PhotoReader, string> = {
  kyakaru: 'Read by KYA KARU’s AI reader',
  'kyakaru-free': 'Read by KYA KARU’s free backup reader (Google Gemini)',
  own: 'Read with your own AI key',
};

export default function PhotoPage() {
  const hydrated = useHydrated();
  if (!hydrated) return null;
  return <PhotoFlow />;
}

function PhotoFlow() {
  const data = useAppData();
  const router = useRouter();
  const [stage, setStage] = useState<Stage>({ kind: 'pick' });
  const [photo, setPhoto] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [keySheet, setKeySheet] = useState(false);
  /** The photo the free reader read, in case the student wants an AI to try it instead. */
  const [lastPhoto, setLastPhoto] = useState<File | null>(null);

  const start = (x: ExtractedTimetable, demo: boolean, from: string, by: string) => {
    setDraft(toDraft(x, data.subjects));
    setStage({ kind: 'review', demo, from, by });
  };

  const onFile = async (file: File | undefined, ai = false) => {
    if (!file) return;
    setLastPhoto(null);
    setPhoto(null);
    setStage({ kind: 'reading', what: file.type.startsWith('image/') ? 'photo' : 'file' });
    const got = await importFile(file);
    if (got.kind === 'error') return setStage({ kind: 'error', error: got.error });
    if (got.kind === 'table') {
      // Excel, Word, CSV, computer-made PDF: read right here, free, no AI.
      const x = tableToTimetable(got.rows);
      if (!x.readable) return setStage({ kind: 'error', error: 'no-table' });
      return start(x, false, `your ${got.source} file`, `Read on your phone from your ${got.source} file. Free, no AI used.`);
    }
    setPhoto(got.preview);
    setStage({ kind: 'reading', what: got.source });
    if (!ai && !keyComesFirst()) {
      const rows = (await readOnPhone(got.canvas)) ?? [];
      // An empty box in a photo is a free period, not a merged cell.
      const x = tableToTimetable(tidyPhotoRows(rows).map((r) => r.map((c) => c || '-')), true);
      if (x.readable && x.classes.length > 2) {
        setLastPhoto(file);
        return start(x, false, `your ${got.source}`, 'Read free on your phone. The photo went nowhere.');
      }
    }
    if (!navigator.onLine) return setStage({ kind: 'error', error: 'offline' });
    try {
      const res = await fetch('/api/timetable-photo', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ image: got.data, mediaType: 'image/jpeg', own: ownKeyForRequest(), freeUsed: freePhotosUsed() }),
      });
      const body = (await res.json().catch(() => ({ error: 'failed' }))) as ExtractedTimetable & { error?: PhotoError; reader?: PhotoReader };
      if (!res.ok || body.error) return setStage({ kind: 'error', error: body.error ?? 'failed' });
      if (body.reader === 'kyakaru' || body.reader === 'kyakaru-free') countFreePhoto();
      start(body, false, `your ${got.source}`, READ_BY[body.reader ?? 'kyakaru']);
    } catch {
      setStage({ kind: 'error', error: 'failed' });
    }
  };

  // Shared from WhatsApp / Gallery / Files (ADR 0034): read it like a picked file.
  useSharedHandoff((s) => s.file && void onFile(s.file));

  const tryDemo = () => {
    setPhoto(demoPhoto());
    setStage({ kind: 'reading', what: 'photo' });
    // A short pause so the scanning animation plays, like the real thing.
    setTimeout(() => start(DEMO_RESULT, true, 'the sample photo', 'Demo: nothing was sent anywhere.'), 1600);
  };

  const save = () => {
    if (!draft) return;
    const today = localToday();
    const plan = planSave(draft, data.subjects, newId);
    const marked = new Set(Object.keys(data.marks).map((k) => k.slice(k.indexOf('|') + 1)));
    updateData((d) => ({
      ...d,
      subjects: plan.subjects,
      periods: plan.periods,
      slots: mergeTimetable(d.slots, plan.slots, marked, today, addDays(today, -1)),
    }));
    buntySay(
      { tone: 'cheer', title: 'Timetable saved 🎉', text: `${plan.slots.length} classes a week. Check the holidays next, then I can plan your bunks.` },
      { asked: true },
    );
    router.push('/attendance/setup/timetable');
  };

  return (
    <main className="stagger space-y-5 pb-4">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader back="/attendance/setup" eyebrow="Timetable" title={stage.kind === 'review' ? 'Check it' : 'Photo or file'} />
      </div>

      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        aria-label="Timetable photo or file"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {stage.kind === 'pick' && <Pick onPick={() => fileRef.current?.click()} onDemo={tryDemo} onKey={() => setKeySheet(true)} />}
      {stage.kind === 'reading' && <Reading photo={photo} what={stage.what} />}
      {keySheet && <AiKeySheet onClose={() => setKeySheet(false)} />}
      {stage.kind === 'error' && (
        <Card style={{ '--i': 1 } as React.CSSProperties} className="space-y-3 text-center">
          <span className="block text-5xl animate-[wiggle_.6s_ease-in-out_2]">🐓</span>
          <p className="text-xl font-black">{ERRORS[stage.error].title}</p>
          <p className="text-sm text-mute">{ERRORS[stage.error].text}</p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {(stage.error === 'not-configured' || stage.error === 'own-key-bad' || stage.error === 'own-key-credit') && (
              <Button variant="accent" onClick={() => setKeySheet(true)}>
                🔑 Use my own AI key
              </Button>
            )}
            <Button variant={stage.error === 'not-configured' ? 'soft' : 'accent'} onClick={() => fileRef.current?.click()}>
              {stage.error === 'not-configured' ? 'Try another photo or file' : 'Try another photo or file'}
            </Button>
            <Button variant="soft" onClick={tryDemo}>
              Try the demo
            </Button>
            <Link href="/attendance/setup/timetable" className="rounded-full px-4 py-3 text-sm font-bold text-mute hover:text-ink">
              Type it in instead
            </Link>
          </div>
        </Card>
      )}
      {stage.kind === 'review' && draft && (
        <Review draft={draft} setDraft={setDraft} photo={photo} demo={stage.demo} from={stage.from} by={stage.by} hasClasses={data.slots.length > 0} hasMarks={Object.keys(data.marks).length > 0} onSave={save} onRetake={() => fileRef.current?.click()} onAi={lastPhoto ? () => void onFile(lastPhoto, true) : undefined} />
      )}
    </main>
  );
}

function Pick({ onPick, onDemo, onKey }: { onPick: () => void; onDemo: () => void; onKey: () => void }) {
  const saved = useSavedKey();
  return (
    <>
      <button
        style={{ '--i': 1 } as React.CSSProperties}
        onClick={onPick}
        className="group relative block w-full overflow-hidden rounded-[32px] border-2 border-dashed border-indigo/40 bg-indigo/5 px-6 py-12 text-center transition-all duration-500 hover:-translate-y-1 hover:border-indigo hover:bg-indigo/10"
      >
        <span className="relative mx-auto grid size-24 place-items-center rounded-[28px] bg-indigo text-5xl text-white shadow-[0_18px_40px_rgb(91_61_245/0.35)] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
          📷
          <span className="absolute -right-2 -bottom-2 grid size-10 place-items-center rounded-full bg-ink text-2xl animate-bob">🐓</span>
        </span>
        <span className="mt-6 block text-2xl leading-none font-black uppercase [font-stretch:120%]">Snap or upload your timetable</span>
        <span className="mt-2 block text-sm text-mute">A photo, a screenshot, or the file your CR sent on WhatsApp.</span>
        <span className="mt-4 flex flex-wrap justify-center gap-1.5">
          {['📷 Photo', '📄 PDF', '📊 Excel', '📝 Word', '🧾 CSV'].map((x, i) => (
            <span key={x} style={{ animationDelay: `${i * 80}ms` }} className="animate-[pop_.5s_ease-out_both] rounded-full bg-white/70 px-3 py-1 text-xs font-bold">
              {x}
            </span>
          ))}
        </span>
        <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-black text-white uppercase transition-transform group-hover:scale-105">Choose photo or file →</span>
      </button>
      <p style={{ '--i': 1 } as React.CSSProperties} className="-mt-2 flex items-center justify-center gap-2 text-center text-xs text-mute">
        <span className="animate-bob">📲</span>
        <span>
          <b className="text-ink">Android tip:</b> with the app installed, share the photo from WhatsApp or Gallery straight to <b className="text-ink">KYA KARU</b>.
        </span>
      </p>

      <div style={{ '--i': 2 } as React.CSSProperties} className="grid gap-3 sm:grid-cols-3">
        {[
          ['1', 'Bunty reads it', 'Subjects, days, times, rooms and labs.'],
          ['2', 'You check it', 'Every row is editable. Fix, add or delete.'],
          ['3', 'Save', 'Nothing is saved until you say so.'],
        ].map(([n, t, s]) => (
          <div key={n} className="rounded-[20px] bg-bone-2 p-4">
            <span className="grid size-7 place-items-center rounded-full bg-ink text-xs font-black text-white">{n}</span>
            <p className="mt-2 font-black">{t}</p>
            <p className="text-xs text-mute">{s}</p>
          </div>
        ))}
      </div>

      <button
        style={{ '--i': 3 } as React.CSSProperties}
        onClick={onKey}
        className="group flex w-full items-center gap-3 rounded-[22px] bg-white/60 p-4 text-left transition-all duration-300 hover:-translate-y-0.5 hover:bg-white"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-ink text-xl transition-transform duration-300 group-hover:-rotate-12">🔑</span>
        <span className="min-w-0 flex-1">
          <span className="block font-black">{saved ? 'Your own AI key is on' : 'Use your own AI (optional)'}</span>
          <span className="block text-xs text-mute">
            {saved
              ? `${providerById(saved.provider)?.label} · ${maskKey(saved.key)} · used ${saved.first ? 'first' : 'when the free reader can’t'}`
              : 'For messy photos the free reader can’t manage. A Gemini key is free.'}
          </span>
        </span>
        <span className="text-mute transition-transform group-hover:translate-x-1">→</span>
      </button>

      <p style={{ '--i': 4 } as React.CSSProperties} className="rounded-2xl bg-white/50 px-4 py-3 text-xs leading-relaxed text-mute">
        🔒 <b className="text-ink">Privacy:</b> files and photos are read right here on your phone, sent nowhere. Only if your phone can&apos;t read a photo is it sent once
        to an AI: your own key&apos;s, or KYA KARU&apos;s if one is switched on. KYA KARU doesn&apos;t keep the photo, only the timetable you confirm, and only on this phone.
      </p>

      <div style={{ '--i': 5 } as React.CSSProperties} className="flex flex-wrap items-center justify-center gap-3 text-sm">
        <button onClick={onDemo} className="font-bold text-indigo underline-offset-4 hover:underline">
          ✨ See a demo first
        </button>
        <span className="text-mute">·</span>
        <Link href="/attendance/setup/timetable" className="font-bold text-mute hover:text-ink">
          Type it in instead
        </Link>
      </div>
    </>
  );
}

function Reading({ photo, what }: { photo: string | null; what: string }) {
  return (
    <div style={{ '--i': 1 } as React.CSSProperties} className="space-y-4 text-center">
      <div className="relative mx-auto aspect-[4/3] max-w-lg overflow-hidden rounded-[28px] bg-ink shadow-[0_20px_50px_rgb(11_11_11/0.25)]">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="Your timetable photo" className="size-full object-contain opacity-80" />
        ) : (
          <div className="grid size-full place-items-center text-6xl">{what === 'photo' ? '📷' : '📄'}</div>
        )}
        {/* Scanning beam */}
        <div className="pointer-events-none absolute inset-x-0 h-24 animate-[scan_1.6s_ease-in-out_infinite_alternate] bg-gradient-to-b from-transparent via-indigo/45 to-transparent motion-reduce:hidden" />
        <div className="pointer-events-none absolute inset-0 [background:repeating-linear-gradient(0deg,transparent_0_22px,rgb(255_255_255/0.06)_22px_23px)]" />
      </div>
      <p className="text-lg font-black">
        Bunty is reading your {what}<span className="inline-block animate-pulse">…</span>
      </p>
      <p className="text-xs text-mute">{what === 'file' ? 'Just a moment.' : '10–30 seconds. The first photo takes longer: the free reader downloads once (about 7 MB).'}</p>
    </div>
  );
}

function Review({
  draft,
  setDraft,
  photo,
  demo,
  from,
  by,
  hasClasses,
  hasMarks,
  onSave,
  onRetake,
  onAi,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  photo: string | null;
  demo: boolean;
  from: string;
  by: string;
  hasClasses: boolean;
  hasMarks: boolean;
  onSave: () => void;
  onRetake: () => void;
  /** Lots wrong? Let an AI read the same photo. */
  onAi?: () => void;
}) {
  const [day, setDay] = useState<Weekday>(draft.classes[0]?.weekday ?? 1);
  const [zoom, setZoom] = useState(false);
  const issues = useMemo(() => draftIssues(draft), [draft]);
  const usedSubjects = draft.subjects.filter((s) => draft.classes.some((c) => c.subject === s.key));
  const todays = draft.classes.filter((c) => c.weekday === day);

  // A time the reader couldn't make out is the same for every class in that period: fill it once.
  const setTime = (c: DraftClass, edge: 'start' | 'end', time: string) =>
    isUnknownTime(c[edge])
      ? setDraft({ ...draft, classes: draft.classes.map((x) => ({ ...x, start: x.start === c[edge] ? time : x.start, end: x.end === c[edge] ? time : x.end })) })
      : setClass(c.key, { [edge]: time });
  const setClass = (key: string, p: Partial<DraftClass>) => setDraft({ ...draft, classes: draft.classes.map((c) => (c.key === key ? { ...c, ...p } : c)) });
  const setSubject = (key: string, p: Partial<DraftSubject>) => setDraft({ ...draft, subjects: draft.subjects.map((s) => (s.key === key ? { ...s, ...p } : s)) });
  const removeClass = (key: string) => setDraft({ ...draft, classes: draft.classes.filter((c) => c.key !== key) });
  const addClass = () => {
    const last = todays[todays.length - 1];
    setDraft({
      ...draft,
      classes: [...draft.classes, { key: `dc-new-${Date.now()}`, weekday: day, start: last?.end ?? '09:00', end: '', subject: usedSubjects[0]?.key ?? draft.subjects[0]?.key ?? '', room: '' }],
    });
  };
  const addSubject = () => {
    const key = `ds-new-${Date.now()}`;
    setDraft({ ...draft, subjects: [...draft.subjects, { key, name: '', code: '', type: 'theory' }] });
  };

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-6 lg:space-y-0">
      {/* The photo, to compare against */}
      <div className="space-y-3 lg:sticky lg:top-10">
        <div style={{ '--i': 1 } as React.CSSProperties} className="flex items-start gap-3 rounded-[24px] bg-ink p-4 text-white">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo text-2xl animate-bob">🐓</span>
          <div className="min-w-0">
            <p className="font-black">
              I read {draft.classes.length} classes and {usedSubjects.length} subjects from {from}.
            </p>
            <p className="mt-1 text-sm text-white/70">Check them against {photo ? 'the photo' : 'your file'} and fix anything I got wrong. Nothing is saved until you confirm.</p>
            <p className="mt-2 text-[11px] text-white/50">{by}</p>
            {draft.note && <p className="mt-2 rounded-xl bg-call/20 px-3 py-2 text-xs text-call">⚠ {draft.note}</p>}
            {demo && <p className="mt-2 text-[11px] font-bold tracking-wider text-white/50 uppercase">Demo · sample timetable</p>}
          </div>
        </div>
        {photo && (
          <button
            onClick={() => setZoom((z) => !z)}
            style={{ '--i': 2 } as React.CSSProperties}
            className={`block w-full overflow-hidden rounded-[24px] bg-bone-2 shadow-[0_1px_0_var(--color-line)] transition-all duration-500 ${zoom ? '' : 'max-h-56 lg:max-h-none'}`}
            aria-label={zoom ? 'Shrink photo' : 'Enlarge photo'}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="Your timetable photo" className="w-full object-contain" />
          </button>
        )}
        <button onClick={onRetake} className="text-xs font-bold text-mute hover:text-ink">
          📷 Use a different photo or file
        </button>
        {onAi && (
          <button onClick={onAi} className="ml-4 text-xs font-bold text-indigo hover:underline">
            ✨ Lots wrong? Read it with AI
          </button>
        )}
      </div>

      <div className="space-y-5">
        {/* Subjects */}
        <Card style={{ '--i': 3 } as React.CSSProperties} className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Subjects · {usedSubjects.length}</p>
            <button onClick={addSubject} className="text-xs font-bold text-indigo">
              + Add subject
            </button>
          </div>
          {draft.subjects.map((s) => {
            const used = draft.classes.filter((c) => c.subject === s.key).length;
            if (!used && s.name) return null;
            return (
              <div key={s.key} className="grid grid-cols-[1fr_5.5rem] gap-2 rounded-2xl bg-white/50 p-2.5 sm:grid-cols-[1fr_6rem_7rem]">
                <input aria-label="Subject name" className={inputClass} placeholder="Subject name" value={s.name} onChange={(e) => setSubject(s.key, { name: e.target.value })} />
                <input aria-label="Short code" className={inputClass} placeholder="Code" value={s.code} onChange={(e) => setSubject(s.key, { code: e.target.value })} />
                <select aria-label="Type" className={`${inputClass} col-span-2 sm:col-span-1`} value={s.type} onChange={(e) => setSubject(s.key, { type: e.target.value as SubjectType })}>
                  <option value="theory">Theory</option>
                  <option value="lab">Lab</option>
                  <option value="tutorial">Tutorial</option>
                </select>
                <p className="col-span-2 text-[11px] text-mute sm:col-span-3">
                  {used} {used === 1 ? 'class' : 'classes'} a week
                  {s.existingId && <span className="ml-2 rounded-full bg-skip/15 px-2 py-0.5 font-bold text-skip">✓ matches your {s.name || s.code}, marks kept</span>}
                </p>
              </div>
            );
          })}
        </Card>

        {/* Classes by day */}
        <Card style={{ '--i': 4 } as React.CSSProperties} className="space-y-3">
          <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Weekly classes · {draft.classes.length}</p>
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Day">
            {DAYS.map((d) => {
              const n = draft.classes.filter((c) => c.weekday === d).length;
              const bad = draft.classes.some((c) => c.weekday === d && issues.has(c.key));
              const on = d === day;
              return (
                <button
                  key={d}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setDay(d)}
                  className={`relative min-w-14 flex-1 rounded-2xl px-2 py-2 text-center transition-all duration-300 ${on ? 'bg-ink text-white' : 'bg-white/60 hover:bg-white'}`}
                >
                  <span className="block text-xs font-black uppercase">{short(d)}</span>
                  <span className={`text-[11px] ${on ? 'text-white/60' : 'text-mute'}`}>{n}</span>
                  {bad && <span className="absolute top-1 right-1 size-2 rounded-full bg-must" aria-label="needs a fix" />}
                </button>
              );
            })}
          </div>

          {todays.length === 0 && <p className="py-4 text-center text-sm text-mute">No classes on {WEEKDAY_NAMES[day]}.</p>}
          <ul className="space-y-2">
            {todays.map((c) => {
              const issue = issues.get(c.key);
              return (
                <li key={c.key} className={`space-y-2 rounded-2xl p-2.5 transition-colors ${issue ? 'bg-must/10 ring-1 ring-must/40' : 'bg-white/50'}`}>
                  <div className="flex items-center gap-2">
                    <input aria-label="Starts" type="time" className={`${inputClass} w-[7.2rem]`} value={isUnknownTime(c.start) ? '' : c.start} onChange={(e) => setTime(c, 'start', e.target.value)} />
                    <span className="text-mute">–</span>
                    <input aria-label="Ends" type="time" className={`${inputClass} w-[7.2rem]`} value={isUnknownTime(c.end) ? '' : c.end} onChange={(e) => setTime(c, 'end', e.target.value)} />
                    <button onClick={() => removeClass(c.key)} aria-label="Delete class" className="ml-auto grid size-10 shrink-0 place-items-center rounded-full text-mute transition-all hover:rotate-90 hover:bg-must/10 hover:text-must">
                      ✕
                    </button>
                  </div>
                  <div className="grid grid-cols-[1fr_6.5rem] gap-2">
                    <select aria-label="Subject" className={inputClass} value={c.subject} onChange={(e) => setClass(c.key, { subject: e.target.value })}>
                      {draft.subjects.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.code ? `${s.code} · ` : ''}
                          {s.name || 'New subject'}
                        </option>
                      ))}
                    </select>
                    <input aria-label="Room" className={inputClass} placeholder="Room" value={c.room} onChange={(e) => setClass(c.key, { room: e.target.value })} />
                  </div>
                  {issue && <p className="text-xs font-bold text-must">⚠ {isUnknownTime(c.start) || isUnknownTime(c.end) ? 'I couldn’t read this time. Fill it once, every class in this period gets it.' : ISSUE[issue]}</p>}
                  {!issue && c.start && c.end && <p className="text-[11px] text-mute">{to12h(c.start)} – {to12h(c.end)}</p>}
                </li>
              );
            })}
          </ul>
          <button onClick={addClass} className="w-full rounded-2xl border-2 border-dashed border-ink/15 py-3 text-sm font-bold text-mute transition-colors hover:border-indigo hover:text-indigo">
            + Add a class on {WEEKDAY_NAMES[day]}
          </button>
        </Card>

        <div style={{ '--i': 5 } as React.CSSProperties} className="sticky bottom-24 z-10 space-y-2 lg:bottom-6">
          {hasClasses && (
            <p className="rounded-2xl bg-bone-2/95 px-3 py-2 text-xs text-mute backdrop-blur">
              {hasMarks
                ? 'This replaces your weekly classes from today. Attendance you already marked stays as it was.'
                : 'This replaces the weekly classes you have now.'}
            </p>
          )}
          <Button variant="accent" className="w-full shadow-[0_12px_30px_rgb(91_61_245/0.35)] disabled:bg-[#b3a8ee] disabled:opacity-100" disabled={issues.size > 0 || draft.classes.length === 0} onClick={onSave}>
            {issues.size > 0 ? `Fix ${issues.size} ${issues.size === 1 ? 'row' : 'rows'} to save` : `Looks right, save ${draft.classes.length} classes ✓`}
          </Button>
        </div>
      </div>
    </div>
  );
}

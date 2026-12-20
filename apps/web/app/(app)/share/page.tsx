'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/ui';
import { buntyPrefs } from '@/lib/bunty';
import { SHARE_TARGETS, clearShared, guessKind, peekShared, type ShareKind, type Shared } from '@/lib/shared-file';
import { useAppData, useHydrated } from '@/lib/store';

/**
 * "Share to KYA KARU" (ADR 0034). The phone's share menu sent a photo, file or text here;
 * Bunty shows what came in and asks what it is, then the right screen reads it exactly
 * like a file picked inside the app (the same Check-it step, nothing saved until confirmed).
 */
export default function SharePage() {
  const hydrated = useHydrated();
  if (!hydrated) return null;
  return <ShareIn />;
}

const KINDS: { kind: ShareKind; emoji: string; title: string; en: string; hi: string; needsSemester: boolean }[] = [
  { kind: 'timetable', emoji: '🗓️', title: 'Class timetable', en: 'Days, times, subjects, rooms', hi: 'Din, time, subjects, rooms', needsSemester: false },
  { kind: 'exams', emoji: '📝', title: 'Exam schedule', en: 'Date sheet: yours or a senior’s', hi: 'Date sheet: teri ya senior ki', needsSemester: true },
  { kind: 'calendar', emoji: '🪔', title: 'College calendar', en: 'Holidays, breaks, exam weeks', hi: 'Chhuttiyan, breaks, exam weeks', needsSemester: true },
];

function ShareIn() {
  const data = useAppData();
  const router = useRouter();
  const en = buntyPrefs(data).lang === 'english';
  const [got, setGot] = useState<Shared | null | 'none'>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    let url: string | null = null;
    void peekShared().then((s) => {
      if (!s.file && !s.text) return setGot('none');
      setGot(s);
      if (s.file?.type.startsWith('image/')) setPreview((url = URL.createObjectURL(s.file)));
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  if (got === null) {
    return (
      <main className="grid min-h-[60vh] place-items-center">
        <span className="text-6xl animate-bob">📥</span>
      </main>
    );
  }

  if (got === 'none') {
    return (
      <main className="stagger space-y-5 pt-2">
        <div style={{ '--i': 0 } as React.CSSProperties}>
          <PageHeader back="/home" eyebrow="Share to KYA KARU" title="Nothing came through" />
        </div>
        <p style={{ '--i': 1 } as React.CSSProperties} className="rounded-[22px] bg-bone-2 p-4 text-sm">
          🐓{' '}
          {en
            ? 'I didn’t get a file. Open KYA KARU once with internet (so it can set itself up), then share again. Or just upload it from inside the app:'
            : 'Mujhe koi file nahi mili. KYA KARU ek baar net ke saath khol (taaki set ho jaye), phir dobara share kar. Ya seedha app ke andar se upload kar:'}
        </p>
        <div style={{ '--i': 2 } as React.CSSProperties} className="grid gap-2">
          {KINDS.map((k) => (
            <Link key={k.kind} href={SHARE_TARGETS[k.kind].replace('?shared=1', '')} className="flex items-center gap-3 rounded-[20px] bg-white/60 p-4 font-bold hover:bg-white">
              <span className="text-2xl">{k.emoji}</span>
              <span className="flex-1">{k.title}</span>
              <span className="text-mute">→</span>
            </Link>
          ))}
        </div>
      </main>
    );
  }

  const name = got.file?.name ?? (en ? 'Shared text' : 'Share kiya text');
  const guess = guessKind(got.file?.name ?? '', got.text);
  const hasSemester = !!data.semester;
  // Text can only be pasted into the exam and calendar readers; the timetable needs a photo or file.
  const textOnly = !got.file;
  const order = [guess, ...KINDS.map((k) => k.kind).filter((k) => k !== guess)];

  const go = (kind: ShareKind) => router.push(SHARE_TARGETS[kind]);
  const cancel = async () => {
    await clearShared();
    router.push('/home');
  };

  return (
    <main className="stagger space-y-5 pt-2">
      <div style={{ '--i': 0 } as React.CSSProperties}>
        <PageHeader back="/home" eyebrow="Share to KYA KARU" title={en ? 'Got it 📥' : 'Mil gaya 📥'} />
      </div>

      <section style={{ '--i': 1 } as React.CSSProperties} className="relative overflow-hidden rounded-[28px] bg-ink p-4 text-white">
        <span aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-indigo/50 blur-3xl animate-pulse" />
        <div className="relative flex items-center gap-4">
          <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white/10 text-4xl animate-[pop_.5s_ease-out_both]">
            {preview ? (
              <img src={preview} alt="" className="size-full object-cover" />
            ) : (
              fileEmoji(got.file)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 leading-tight font-black [overflow-wrap:anywhere]">{name}</p>
            <p className="mt-1 text-xs text-white/60">
              {got.file ? `${kindOf(got.file)} · ${size(got.file.size)}` : `${got.text!.split('\n').length} line${got.text!.includes('\n') ? 's' : ''}`}
            </p>
          </div>
        </div>
        <p className="relative mt-4 flex items-start gap-2 text-sm">
          <span className="text-xl animate-bob">🐓</span>
          <span>{en ? 'What is this? Pick one and I’ll read it. Nothing is saved until you check it.' : 'Ye kya hai? Ek chun, main padh leta hoon. Check kiye bina kuch save nahi hoga.'}</span>
        </p>
      </section>

      <div className="grid gap-2.5">
        {order.map((kind, i) => {
          const k = KINDS.find((x) => x.kind === kind)!;
          const blocked = (k.needsSemester && !hasSemester) || (textOnly && kind === 'timetable');
          const why = textOnly && kind === 'timetable' ? (en ? 'Needs a photo or file' : 'Photo ya file chahiye') : en ? 'Set up your semester first' : 'Pehle semester set kar';
          return (
            <button
              key={kind}
              type="button"
              disabled={blocked}
              onClick={() => go(kind)}
              style={{ '--i': i + 2 } as React.CSSProperties}
              className={`group relative flex w-full items-center gap-3 overflow-hidden rounded-[22px] p-4 text-left transition-all duration-300 disabled:opacity-45 ${
                i === 0 && !blocked ? 'bg-indigo text-white shadow-[0_14px_34px_rgb(91_61_245/0.3)] hover:-translate-y-0.5' : 'bg-bone-2 shadow-[0_1px_0_var(--color-line)] enabled:hover:-translate-y-0.5'
              }`}
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 text-2xl transition-transform duration-300 group-enabled:group-hover:scale-110 group-enabled:group-hover:-rotate-6">
                {k.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-black">{k.title}</span>
                <span className={`block text-xs ${i === 0 && !blocked ? 'text-white/70' : 'text-mute'}`}>{blocked ? why : en ? k.en : k.hi}</span>
              </span>
              {i === 0 && !blocked && (
                <span className="shrink-0 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-black tracking-wider uppercase">{en ? 'Bunty’s guess' : 'Bunty ka guess'}</span>
              )}
              {!(i === 0 && !blocked) && <span className="text-mute transition-transform group-enabled:group-hover:translate-x-1">→</span>}
            </button>
          );
        })}
      </div>

      {!hasSemester && (
        <Link href="/attendance/setup" className="block text-center text-sm font-bold text-indigo underline-offset-4 hover:underline">
          {en ? 'Set up your semester →' : 'Semester set kar →'}
        </Link>
      )}

      <button type="button" onClick={() => void cancel()} className="mx-auto block text-sm font-bold text-mute hover:text-ink">
        {en ? 'Not now, throw it away' : 'Abhi nahi, hata de'}
      </button>
    </main>
  );
}

function fileEmoji(f: File | null): string {
  if (!f) return '💬';
  if (/pdf/i.test(f.type) || /\.pdf$/i.test(f.name)) return '📄';
  if (/sheet|csv/i.test(f.type) || /\.(xlsx|csv)$/i.test(f.name)) return '📊';
  if (/word/i.test(f.type) || /\.docx$/i.test(f.name)) return '📝';
  return '📎';
}

function kindOf(f: File): string {
  if (f.type.startsWith('image/')) return 'Photo';
  const ext = f.name.split('.').pop()?.toUpperCase();
  return ext && ext.length <= 4 ? ext : 'File';
}

function size(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { recommendDay, sessionKey, summarise } from '@kyakaru/core/attendance';
import { BuntySettingsSheet } from '@/components/bunty-settings';
import { buntyPrefs, buntySays, type Line, type Tone } from '@/lib/bunty';
import { buntyDismiss, buntySay, useBuntyMessages, type BuntyMessage } from '@/lib/bunty-bus';
import { buntyReply, replyLanguage, runAiReply, type ChatReply } from '@/lib/bunty-chat';
import { announceMarks, callBuntyAi, canListen, changedMarks, micProblem, recognizer, speechLang, type Recognizer } from '@/lib/bunty-voice';
import { isChill, localToday, pastUnmarked, planningInputs, useModel } from '@/lib/model';
import { SAVE_FAILED, readData, updateData, useAppData, useHydrated, type AppData, type BuntyLang } from '@/lib/store';
import { undoChange } from '@/lib/undo';
import type { AttendanceModel } from '@/lib/model';

const TONE: Record<Tone, { ring: string; chip: string }> = {
  danger: { ring: 'shadow-[0_0_0_2px_var(--color-must),0_20px_50px_rgb(229_72_77/0.25)]', chip: 'bg-must text-white' },
  warn: { ring: 'shadow-[0_0_0_2px_var(--color-call),0_20px_50px_rgb(11_11_11/0.18)]', chip: 'bg-call text-ink' },
  ok: { ring: 'shadow-[0_20px_50px_rgb(11_11_11/0.18)]', chip: 'bg-white/15 text-white' },
  cheer: { ring: 'shadow-[0_0_0_2px_var(--color-skip),0_20px_50px_rgb(48_164_108/0.25)]', chip: 'bg-skip text-white' },
};

/**
 * Active Bunty (ADR 0022): pop-ups at the side of the screen, and on attendance
 * pages a floating Bunty the student can tap to hear what he thinks right now.
 */
export function BuntyHost() {
  const data = useAppData();
  const hydrated = useHydrated();
  const pathname = usePathname();
  const messages = useBuntyMessages();
  const [settings, setSettings] = useState(false);
  const prefs = buntyPrefs(data);
  // Not on setup screens: they have their own sticky Save buttons.
  const onAttendance = pathname.startsWith('/attendance') && !pathname.startsWith('/attendance/setup') && !pathname.startsWith('/attendance/chat');

  useEffect(() => {
    const full = () => buntySay({ tone: 'danger', title: 'Not saved ⚠️', text: 'This browser’s storage is full or blocked, so changes go when you close it. Free some space, or save a backup from Me.' }, { asked: true });
    window.addEventListener(SAVE_FAILED, full);
    return () => window.removeEventListener(SAVE_FAILED, full);
  }, []);

  if (!hydrated) return null;
  return (
    <>
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 top-3 z-[80] flex flex-col items-center gap-2 lg:inset-x-auto lg:top-auto lg:right-6 lg:bottom-28 lg:items-end"
      >
        {messages.map((m) => (
          <Toast key={m.id} m={m} onSettings={() => setSettings(true)} />
        ))}
      </div>
      {onAttendance && prefs.mode !== 'off' && <AskBunty data={data} active={prefs.mode === 'active'} />}
      {settings && <BuntySettingsSheet onClose={() => setSettings(false)} />}
    </>
  );
}

function Toast({ m, onSettings }: { m: BuntyMessage; onSettings: () => void }) {
  const [hover, setHover] = useState(false);
  useEffect(() => {
    if (hover || m.stay) return;
    const t = setTimeout(() => buntyDismiss(m.id), m.tone === 'danger' ? 12000 : 7000);
    return () => clearTimeout(t);
  }, [hover, m.id, m.tone, m.stay]);
  const tone = TONE[m.tone];
  return (
    <div
      role="status"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      className={`pointer-events-auto w-full max-w-sm rounded-[24px] bg-ink p-4 text-white animate-[buntyIn_.55s_cubic-bezier(.16,1,.3,1)] ${tone.ring}`}
    >
      <div className="flex items-start gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-full text-2xl ${tone.chip} ${m.tone === 'danger' ? 'animate-[wiggle_.6s_ease-in-out_2]' : 'animate-bob'}`}>🐓</span>
        <div className="min-w-0 flex-1">
          <p className="font-black leading-tight">{m.title}</p>
          <p className="mt-1 text-sm leading-snug text-white/75">{m.text}</p>
        </div>
        <button onClick={() => buntyDismiss(m.id)} aria-label="Close" className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-full text-white/50 transition-transform hover:rotate-90 hover:text-white">
          ×
        </button>
      </div>
      <div className="mt-3 flex items-center gap-2">
        {m.action && (
          <button
            onClick={() => {
              m.action!.run();
              buntyDismiss(m.id);
            }}
            className="rounded-full bg-white px-3.5 py-2 text-xs font-black text-ink uppercase transition-transform hover:scale-105"
          >
            {m.action.label}
          </button>
        )}
        <button onClick={() => buntyDismiss(m.id)} className="rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold uppercase hover:bg-white/20">
          Got it
        </button>
        <button onClick={onSettings} className="ml-auto text-[11px] font-bold tracking-wider text-white/50 uppercase hover:text-white" aria-label="Bunty settings">
          🔕 Quieter
        </button>
      </div>
    </div>
  );
}

/**
 * The floating Bunty (ADR 0022, ADR 0040). Tapping him doesn't open a page: a small
 * mic pops up and he listens. "Mark my OS class present" is marked on the spot,
 * the class lights up on Today, and Undo is one tap away. The full chat is a link.
 */
function AskBunty({ data, active }: { data: AppData; active: boolean }) {
  const today = localToday();
  const model = useModel(data, today);
  const greeted = useRef(false);
  const mic = useQuickMic(today, buntyPrefs(data).lang);

  // In active mode Bunty says hello once per visit when something needs attention.
  useEffect(() => {
    if (!active || greeted.current || !model.ready) return;
    greeted.current = true;
    const missing = isChill(data, today) ? 0 : pastUnmarked(model, data, today).length;
    if (missing > 0) {
      const en = buntyPrefs(data).lang === 'english';
      buntySay({
        tone: 'warn',
        title: en ? `${missing} classes not marked` : `${missing} classes mark nahi ki`,
        text: en ? 'Mark them so my numbers stay right, or just tell me: tap me and say it.' : 'Mark kar de, warna mere numbers galat honge. Ya mujhe tap karke bol de.',
      });
    }
  }, [active, model, data, today]);

  return (
    <>
      {mic.open && <MicPanel mic={mic} />}
      <button
        type="button"
        onClick={() => (mic.open ? mic.close() : mic.openAndListen())}
        aria-label={mic.open ? 'Close Bunty’s mic' : 'Talk to Bunty'}
        aria-expanded={mic.open}
        className={`group fixed right-4 bottom-24 z-[60] flex items-center gap-2 rounded-full p-1.5 text-white shadow-[0_14px_34px_rgb(11_11_11/0.3)] transition-[transform,background-color] duration-500 hover:-translate-y-1 lg:right-6 lg:bottom-6 lg:py-2 lg:pr-4 lg:pl-2 ${mic.phase === 'listening' ? 'bg-indigo' : 'bg-ink'}`}
      >
        <span className={`relative grid size-10 place-items-center rounded-full text-2xl transition-colors duration-500 ${mic.phase === 'listening' ? 'bg-white/20' : 'bg-indigo'}`}>
          {mic.phase === 'listening' && <span className="absolute inset-0 rounded-full bg-white/30 animate-ping motion-reduce:animate-none" aria-hidden />}
          <span className="relative">{mic.phase === 'listening' ? '🎤' : '🐓'}</span>
        </span>
        <span className="hidden text-xs font-black tracking-wider uppercase lg:inline">
          {mic.phase === 'listening' ? 'Listening…' : mic.open ? 'Close' : 'Ask Bunty'}
          {active && !mic.open && <span className="ml-2 inline-block size-2 rounded-full bg-skip align-middle shadow-[0_0_0_3px_rgb(48_164_108/0.3)] animate-pulse" aria-label="active" />}
        </span>
        {active && !mic.open && <span className="absolute top-0.5 right-0.5 size-2.5 rounded-full border-2 border-ink bg-skip lg:hidden" aria-hidden />}
      </button>
    </>
  );
}

type MicPhase = 'idle' | 'listening' | 'thinking' | 'done';
interface MicResult {
  readonly text: string;
  readonly tone: Tone;
  readonly link?: { readonly href: string; readonly label: string };
  /** Bunty changed something this time, so Undo is offered. */
  readonly undo?: boolean;
  readonly undone?: boolean;
}

/** Listening, understanding and marking, without the chat screen. */
function useQuickMic(today: string, lang: BuntyLang) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<MicPhase>('idle');
  const [heard, setHeard] = useState('');
  const [result, setResult] = useState<MicResult | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const rec = useRef<Recognizer | null>(null);
  const undoSnap = useRef<{ before: AppData; after: AppData } | null>(null);

  const apply = (reply: ChatReply) => {
    undoSnap.current = null;
    if (reply.change) {
      const before = readData();
      updateData(reply.change);
      undoSnap.current = { before, after: readData() };
      announceMarks(changedMarks(before, readData()));
    }
    setResult({ text: reply.text, tone: reply.tone, ...(reply.link ? { link: reply.link } : {}), ...(reply.change ? { undo: true } : {}) });
    setPhase('done');
  };

  const run = async (raw: string) => {
    const text = raw.trim();
    if (!text) return setPhase('idle');
    setHeard(text);
    setNote(null);
    setPhase('thinking');
    const reply = buntyReply(text, readData(), today);
    if (reply.intent === 'undo') {
      undoLast();
      return;
    }
    if (reply.intent !== 'unknown') {
      // A beat so the student sees Bunty "think" before the class lights up.
      await new Promise((r) => setTimeout(r, 260));
      return apply(reply);
    }
    const replyLang = replyLanguage(text, lang);
    const ai = await callBuntyAi(text, replyLang, today);
    if (ai.ok) return apply(runAiReply(ai.body, readData(), today, replyLang, ai.body.reader === 'own', Math.random, text));
    const en = replyLang === 'english';
    setResult({
      tone: 'warn',
      text: en ? 'I didn’t get that one. Try “mark OS present” or “aaj sir nahi aaye”, or open the chat.' : 'Ye samajh nahi aaya. “OS present mark kar” ya “aaj sir nahi aaye” bol, ya chat khol.',
      link: { href: '/attendance/chat', label: en ? 'Open chat' : 'Chat khol' },
    });
    setPhase('done');
  };

  const undoLast = () => {
    const snap = undoSnap.current;
    undoSnap.current = null;
    if (!snap) {
      setResult({ tone: 'ok', text: lang === 'english' ? 'Nothing to undo right now.' : 'Abhi undo karne ko kuch nahi hai.' });
    } else {
      const now = readData();
      updateData((d) => undoChange(snap.before, snap.after, d));
      announceMarks(changedMarks(now, readData()));
      setResult((r) => (r ? { text: r.text, tone: r.tone, ...(r.link ? { link: r.link } : {}), undone: true } : r));
    }
    setPhase('done');
  };

  const listen = () => {
    rec.current?.stop();
    const r = recognizer();
    setResult(null);
    setHeard('');
    if (!r) {
      setNote(lang === 'english' ? 'This browser can’t listen. Type below, or open KYA KARU in Chrome.' : 'Ye browser sun nahi sakta. Neeche type kar, ya KYA KARU Chrome mein khol.');
      setPhase('idle');
      return;
    }
    r.lang = speechLang(lang);
    r.interimResults = true;
    r.continuous = false;
    let finalText = '';
    r.onresult = (e) => {
      let text = '';
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i]!;
        text += res[0].transcript;
        if (res.isFinal) finalText = text;
      }
      setHeard(text);
    };
    r.onerror = (e) => setNote(micProblem(e.error, lang));
    r.onend = () => {
      rec.current = null;
      if (finalText.trim()) void run(finalText);
      else setPhase((p) => (p === 'listening' ? 'idle' : p));
    };
    rec.current = r;
    setNote(null);
    try {
      // Same one-time privacy note as the chat's mic.
      if (localStorage.getItem('kyakaru:bunty-mic-note') !== 'seen') {
        localStorage.setItem('kyakaru:bunty-mic-note', 'seen');
        setNote('🎤 Your browser turns your voice into text with its own speech service (in Chrome, that’s Google). Bunty only gets the text.');
      }
    } catch {
      /* ignore */
    }
    setPhase('listening');
    try {
      r.start();
    } catch {
      setPhase('idle');
    }
  };

  const openAndListen = () => {
    setOpen(true);
    listen();
  };
  const close = () => {
    rec.current?.stop();
    rec.current = null;
    setOpen(false);
    setPhase('idle');
    setResult(null);
    setHeard('');
    setNote(null);
  };

  useEffect(() => () => rec.current?.stop(), []);

  return { open, phase, heard, result, note, lang, listen, run, undoLast, openAndListen, close, canListen: canListen() };
}

const BARS = [0, 0.15, 0.3, 0.1, 0.25];

function MicPanel({ mic }: { mic: ReturnType<typeof useQuickMic> }) {
  const [typed, setTyped] = useState('');
  const en = mic.lang === 'english';
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = typed;
    setTyped('');
    void mic.run(t);
  };
  // Room under the page while the panel is open, so a class Bunty marks can scroll clear of it.
  useEffect(() => {
    document.body.dataset.mic = 'open';
    return () => {
      delete document.body.dataset.mic;
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && mic.close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mic]);

  const tone = mic.result ? TONE[mic.result.tone] : TONE.ok;
  return (
    <div
      role="dialog"
      aria-label="Bunty is listening"
      className={`fixed right-4 bottom-[calc(6rem+64px)] z-[61] w-[min(360px,calc(100vw-2rem))] rounded-[26px] bg-ink p-4 text-white animate-[buntyIn_.45s_cubic-bezier(.16,1,.3,1)] lg:right-6 lg:bottom-24 ${tone.ring}`}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={mic.phase === 'listening' ? mic.close : mic.listen}
          aria-label={mic.phase === 'listening' ? 'Stop listening' : 'Listen again'}
          className={`relative grid size-12 shrink-0 place-items-center rounded-full text-xl transition-[transform,background-color] duration-300 hover:scale-105 ${mic.phase === 'listening' ? 'bg-indigo' : 'bg-white/10 hover:bg-white/20'}`}
        >
          {mic.phase === 'listening' && <span className="absolute inset-0 rounded-full bg-indigo/60 animate-ping motion-reduce:animate-none" aria-hidden />}
          <span className="relative">{mic.phase === 'thinking' ? '🐓' : '🎤'}</span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold tracking-[.25em] text-white/50 uppercase">
            {mic.phase === 'listening' ? (en ? 'Bunty is listening' : 'Bunty sun raha hai') : mic.phase === 'thinking' ? (en ? 'Bunty is on it' : 'Bunty kar raha hai') : en ? 'Tap the mic and talk' : 'Mic dabaa ke bol'}
          </p>
          {mic.phase === 'listening' && !mic.heard ? (
            <span className="mt-1.5 flex h-5 items-end gap-1" aria-hidden>
              {BARS.map((d, i) => (
                <span key={i} className="h-full w-1 origin-bottom rounded-full bg-[#a99bff] animate-[eq_.9s_ease-in-out_infinite] motion-reduce:animate-none" style={{ animationDelay: `${d}s` }} />
              ))}
            </span>
          ) : (
            <p className={`mt-0.5 text-[15px] leading-snug font-bold ${mic.heard ? '' : 'text-white/40'}`}>
              {mic.heard ? `“${mic.heard}”` : en ? '“Mark my OS class present”' : '“OS present mark kar de”'}
              {mic.phase === 'thinking' && <span className="ml-1 inline-block animate-pulse">…</span>}
            </p>
          )}
        </div>
        <button type="button" onClick={mic.close} aria-label="Close" className="-mt-6 -mr-1 grid size-8 shrink-0 place-items-center rounded-full text-white/50 transition-transform hover:rotate-90 hover:text-white">
          ×
        </button>
      </div>

      {mic.note && <p className="mt-3 rounded-2xl bg-white/10 px-3 py-2 text-xs leading-snug text-white/80">{mic.note}</p>}

      {mic.result && (
        <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-white/[.07] p-3 animate-rise">
          <span className={`grid size-8 shrink-0 place-items-center rounded-full text-lg ${tone.chip} animate-pop`}>🐓</span>
          <div className="min-w-0 flex-1">
            <p className={`text-sm leading-snug ${mic.result.undone ? 'text-white/50 line-through' : 'text-white/90'}`}>{mic.result.text}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {mic.result.undo && (
                <button type="button" onClick={mic.undoLast} className="rounded-full bg-white px-3 py-1.5 text-[11px] font-black tracking-wider text-ink uppercase transition-transform hover:scale-105">
                  ↩ Undo
                </button>
              )}
              {mic.result.undone && <span className="text-[11px] font-bold tracking-wider text-white/50 uppercase">{en ? 'Undone' : 'Wapas kar diya'}</span>}
              {mic.result.link && (
                <Link href={mic.result.link.href} onClick={mic.close} className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase hover:bg-white/20">
                  {mic.result.link.label} →
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="mt-3 flex items-center gap-2">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={mic.canListen ? (en ? 'or type it…' : 'ya type kar…') : en ? 'Type it: “mark OS present”' : 'Type kar: “OS present”'}
          aria-label="Type to Bunty"
          className="h-10 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-sm text-white placeholder:text-white/35 focus:bg-white/15 focus:outline-none"
        />
        <Link href="/attendance/chat" onClick={mic.close} className="shrink-0 rounded-full px-2 py-2 text-[11px] font-bold tracking-wider text-white/55 uppercase hover:text-white">
          {en ? 'Full chat' : 'Poori chat'} ↗
        </Link>
      </form>
    </div>
  );
}

/** Bunty's one-line take on right now, from core's numbers. */
export function brief(data: AppData, model: AttendanceModel, today: string): Line {
  const en = buntyPrefs(data).lang === 'english';
  if (!model.ready) {
    return { tone: 'ok', title: en ? "Let's set up first" : 'Pehle setup kar le', text: en ? 'Add your semester, subjects and timetable, then I can plan your bunks.' : 'Semester, subjects aur timetable daal de, phir main bunks plan karta hoon.' };
  }
  if (isChill(data, today)) {
    return { tone: 'ok', title: en ? 'Chill mode is on 😴' : 'Chill mode on hai 😴', text: en ? 'Ask me your routine, or say “I’ll start attending from today”.' : 'Routine pooch le, ya bol “aaj se class start kar raha hoon”.' };
  }
  const todays = model.open.filter((s) => s.date === today && !data.marks[sessionKey(s.date, s.slotId)]);
  const overall = { ...summarise(model.overall!), safeSkips: summarise(model.planOverall!).safeSkips };
  if (todays.length === 0) {
    return {
      tone: 'cheer',
      title: en ? 'Nothing left to decide today' : 'Aaj decide karne ko kuch nahi',
      text: en ? `Overall ${overall.percent === null ? '—' : Math.floor(overall.percent)}%, ${overall.safeSkips} safe bunks left. Rest up 😴` : `Overall ${overall.percent === null ? '—' : Math.floor(overall.percent)}%, ${overall.safeSkips} safe bunks bache. Aaram kar 😴`,
    };
  }
  const rec = recommendDay(
    planningInputs(model, today),
    todays.map((s) => ({ id: s.slotId, subjectId: s.subjectId, weight: s.weight, ...(data.important?.[sessionKey(s.date, s.slotId)] ? { important: true } : {}) })),
    { reserve: data.semester?.reserve ?? 2 },
  );
  if (rec.wholeDayOff) {
    return { tone: 'cheer', title: en ? 'Whole day off is safe 😎' : 'Poora din off le sakta hai 😎', text: en ? 'Every class today is skip-safe.' : 'Aaj ki saari classes skip-safe hain.' };
  }
  const top = rec.classes.find((c) => c.verdict === 'must-go') ?? rec.classes.find((c) => c.verdict === 'your-call') ?? rec.classes[0]!;
  const sub = data.subjects.find((s) => s.id === top.subjectId);
  const going = rec.classes.filter((c) => c.recommend === 'attend').length;
  return {
    tone: top.verdict === 'must-go' ? 'warn' : 'ok',
    title: en ? `Go to ${going} of ${rec.classes.length} today` : `Aaj ${rec.classes.length} mein se ${going} jaa`,
    text: buntySays(sub?.code || sub?.name || 'This class', top, buntyPrefs(data).lang),
  };
}

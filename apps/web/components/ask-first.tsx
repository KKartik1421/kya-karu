'use client';

/** "Are you sure?", asked by Bunty instead of the browser's plain box (ADR 0063). One host sits in the app layout. */
import { useEffect, useRef, useState } from 'react';
import { Button } from './ui';

interface Question {
  readonly message: string;
  readonly yes: string;
  readonly answer: (ok: boolean) => void;
}

let show: ((q: Question) => void) | null = null;

/** Resolves true only if the student taps the yes button. */
export function askFirst(message: string, yes = 'Yes, delete'): Promise<boolean> {
  return new Promise((answer) => (show ? show({ message, yes, answer }) : answer(window.confirm(message))));
}

export function AskFirstHost() {
  const [q, setQ] = useState<Question | null>(null);
  const no = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    show = (next) =>
      setQ((old) => {
        old?.answer(false);
        return next;
      });
    return () => {
      show = null;
    };
  }, []);

  useEffect(() => {
    if (!q) return;
    const before = document.activeElement as HTMLElement | null;
    no.current?.focus();
    // First in line, so Escape closes this and not the sheet under it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        q.answer(false);
        setQ(null);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const other = document.activeElement === no.current ? no.current?.nextElementSibling : no.current;
        (other as HTMLElement | null)?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      before?.focus?.();
    };
  }, [q]);

  if (!q) return null;
  const done = (ok: boolean) => {
    q.answer(ok);
    setQ(null);
  };
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center p-5">
      <div aria-hidden onClick={() => done(false)} className="absolute inset-0 animate-[fadeIn_.2s_ease-out] bg-ink/50 backdrop-blur-[2px]" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="ask-first-title"
        aria-describedby="ask-first-text"
        className="relative w-full max-w-sm animate-[pop_.35s_cubic-bezier(.16,1,.3,1)_both] rounded-[32px] bg-bone-2 p-6 pt-12 text-center shadow-[0_30px_80px_rgb(11_11_11/0.35)]"
      >
        <span className="absolute -top-10 left-1/2 -ml-10 grid size-20 animate-[wiggle_.6s_ease-in-out_2] place-items-center rounded-full bg-[#ff6a2b] text-4xl shadow-[0_12px_30px_rgb(255_106_43/0.45)]">🐓</span>
        <p id="ask-first-title" className="text-xl font-black uppercase [font-stretch:125%]">
          Are you sure?
        </p>
        <p id="ask-first-text" className="mt-2 text-sm leading-relaxed whitespace-pre-line text-mute">
          {q.message}
        </p>
        <div className="mt-6 flex gap-2">
          <button ref={no} onClick={() => done(false)} className="flex-1 rounded-full bg-white px-4 py-3 text-sm font-bold transition-transform hover:-translate-y-0.5 active:scale-95">
            Not now
          </button>
          <Button variant="ink" className="flex-1" onClick={() => done(true)}>
            {q.yes}
          </Button>
        </div>
      </div>
    </div>
  );
}

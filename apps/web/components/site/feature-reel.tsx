'use client';

/**
 * "Everything <guide> does for you": every guide's highlights as a pinned sideways reel (ADR 0035).
 * The guide's name in the heading is a picker, underlined in their colour: open it and choose any
 * guide in the squad to swap in their cards. The cards are a row you can swipe, drag or flip with
 * the arrows, so scrolling the page passes the section in one screen; "See all" opens them as a grid.
 * Guides and cards come from the registry (ADR 0011), illustrations from reel-visuals.tsx.
 */
import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { GUIDE_COLORS } from '@/lib/mascots';
import { GenericVisual, GUIDE_ICONS, REEL_VISUALS } from './reel-visuals';
import { holdScroll } from './site-motion';

export interface ReelGuide {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly highlights: readonly string[];
  /** Everything behind each highlight (ADR 0057), shown when its card is opened. */
  readonly details?: readonly (readonly string[])[];
  /** Where the guide lives in the app. */
  readonly href?: string;
  /** Live now, or the phase it arrives in. */
  readonly live: boolean;
  readonly phase: number;
}

const TINTS = ['#5b3df5', '#0b0b0b', '#e3d6c8', '#cfd5e6', '#5b3df5', '#0b0b0b', '#d4dcd0', '#dcd3e4', '#5b3df5'];
const FALLBACK_ICONS = ['✨', '⚡', '🎯', '🧠', '📌', '🔔'];

export function FeatureReel({ guides, initial }: { guides: readonly ReelGuide[]; initial: string }) {
  const [sel, setSel] = useState(initial);
  const [open, setOpen] = useState(false);
  /** The "switch guide" hint pulses until the picker has been opened once. */
  const [touched, setTouched] = useState(false);
  const g = guides.find((x) => x.id === sel) ?? guides[0]!;
  const items = g.highlights;
  const visuals = REEL_VISUALS[g.id] ?? [];
  const icons = GUIDE_ICONS[g.id] ?? FALLBACK_ICONS;
  const color = GUIDE_COLORS[g.id] ?? '#5b3df5';

  const wrap = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState(0);

  // Close the picker on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!picker.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const [all, setAll] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  /** The card opened into a full panel, and the card it grew out of (ADR 0057). */
  const [opened, setOpened] = useState<{ i: number; el: HTMLElement } | null>(null);

  // Counter follows the row's scroll position.
  const onRowScroll = () => {
    const r = row.current;
    const first = track.current?.firstElementChild as HTMLElement | null;
    if (!r || !first) return;
    const step = first.offsetWidth + 24;
    const max = r.scrollWidth - r.clientWidth;
    const idx = r.scrollLeft >= max - 4 ? items.length - 1 : Math.round(r.scrollLeft / step);
    setAt(Math.min(items.length - 1, Math.max(0, idx)));
  };

  const flip = (dir: 1 | -1) => {
    const r = row.current;
    const first = track.current?.firstElementChild as HTMLElement | null;
    if (!r || !first) return;
    r.scrollBy({ left: dir * (first.offsetWidth + 24), behavior: 'smooth' });
  };

  // Drag the row with a mouse (touch swipes natively).
  useEffect(() => {
    const r = row.current;
    if (!r || all) return;
    let down = false;
    let x0 = 0;
    let s0 = 0;
    let moved = false;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      down = true;
      moved = false;
      x0 = e.clientX;
      s0 = r.scrollLeft;
      r.style.scrollSnapType = 'none';
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - x0;
      if (Math.abs(dx) > 4) moved = true;
      r.scrollLeft = s0 - dx;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      r.style.scrollSnapType = '';
    };
    const onClick = (e: MouseEvent) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    };
    r.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    r.addEventListener('click', onClick, true);
    return () => {
      r.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      r.removeEventListener('click', onClick, true);
    };
  }, [all, g.id]);

  const choose = (id: string) => {
    setSel(id);
    setOpen(false);
    setAt(0);
    if (row.current) row.current.scrollLeft = 0;
  };

  return (
    <section ref={wrap} aria-label="What each guide does" className="relative py-16 md:py-24">
      <div>
        <div className="relative z-20 flex items-end justify-between gap-6 px-5 md:pr-12 md:pl-28">
          <div>
            <h3 className="text-[clamp(26px,3.2vw,44px)] leading-[1.05] font-black tracking-[-.02em] uppercase [font-stretch:125%]">
              Everything{' '}
              {/* On phones the name wraps under "Everything": the extra top margin makes room for the hint tag. */}
              <span ref={picker} className="relative inline-block max-md:mt-[1.15em]">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={open}
                  aria-label={`Showing ${g.name}. Choose another guide`}
                  onClick={() => {
                    setOpen((o) => !o);
                    setTouched(true);
                  }}
                  data-cursor="Switch guide"
                  className="group relative inline-flex -rotate-[1.5deg] items-center gap-[.22em] overflow-hidden rounded-[.22em] py-[.02em] pr-[.16em] pl-[.24em] text-ink uppercase shadow-[0_.12em_0_rgb(11_11_11/0.9)] transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(.16,1,.3,1)] hover:rotate-0 hover:shadow-[0_.06em_0_rgb(11_11_11/0.9)] active:translate-y-[.06em] active:shadow-none"
                  style={{ background: color }}
                >
                  {/* a soft shine sweeps across now and then, so it reads as something to press */}
                  <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 bg-white/45 blur-[2px] animate-[shine_3.2s_ease-in-out_infinite] motion-reduce:hidden" />
                  <span key={g.id} className="relative inline-block animate-[dropIn_.45s_cubic-bezier(.16,1,.3,1)_both]">
                    {g.name}
                  </span>
                  <span
                    aria-hidden
                    className={`relative grid size-[.78em] place-items-center rounded-full bg-ink text-[.38em] text-white transition-transform duration-300 ${open ? 'rotate-180' : 'group-hover:translate-y-[.1em]'}`}
                  >
                    ▼
                  </span>
                </button>
                {/* the hint tag, so it's obvious even when scrolling past fast */}
                {!open && (
                  <span
                    aria-hidden
                    className={`pointer-events-none absolute -top-[1.35em] left-[.2em] rounded-full bg-ink px-[.7em] py-[.25em] text-[clamp(9px,.85vw,11px)] leading-none font-black tracking-[.2em] whitespace-nowrap text-white normal-case [font-stretch:100%] ${touched ? '' : 'animate-[bob_2.4s_ease-in-out_infinite]'}`}
                  >
                    {touched ? 'switch guide' : 'tap · switch guide'} ↓
                  </span>
                )}
                {open && (
                  <ul
                    role="listbox"
                    aria-label="Guides"
                    className="absolute top-full left-0 z-30 mt-3 w-[min(320px,80vw)] origin-top-left animate-[pop_.35s_cubic-bezier(.16,1,.3,1)_both] rounded-[22px] bg-white p-2 text-[15px] tracking-normal normal-case shadow-[0_24px_60px_rgb(11_11_11/0.2)] [font-stretch:100%]"
                  >
                    {guides.map((x) => {
                      const on = x.id === g.id;
                      const c = GUIDE_COLORS[x.id] ?? '#5b3df5';
                      return (
                        <li key={x.id} role="option" aria-selected={on}>
                          <button
                            type="button"
                            onClick={() => choose(x.id)}
                            className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-bone ${on ? 'bg-bone' : ''}`}
                          >
                            <span className="grid size-9 place-items-center rounded-full text-xl" style={{ background: `${c}22` }}>
                              {x.emoji}
                            </span>
                            <span className="flex-1">
                              <span className="block font-black">{x.name}</span>
                              <span className="block text-[11px] font-bold text-mute">{x.live ? 'Live now' : `Coming in Phase ${x.phase}`}</span>
                            </span>
                            <span className="size-2.5 rounded-full" style={{ background: on ? c : 'transparent', boxShadow: `inset 0 0 0 2px ${c}` }} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </span>{' '}
              does
              <span className="block text-indigo">for you.</span>
            </h3>
            {!g.live && (
              <p key={g.id} className="mt-3 inline-flex animate-[dropIn_.45s_cubic-bezier(.16,1,.3,1)_both] rounded-full bg-white/70 px-3 py-1 text-[11px] font-black tracking-[.18em] uppercase">
                Coming in Phase {g.phase} · the plan
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-4">
            {!all && (
              <p className="hidden text-[clamp(60px,9vw,140px)] leading-[.8] font-black text-ink/10 tabular-nums md:block [font-stretch:125%]">
                {String(Math.min(at, items.length - 1) + 1).padStart(2, '0')}
                <span className="text-[.4em]">/{String(items.length).padStart(2, '0')}</span>
              </p>
            )}
            <div className="flex items-center gap-2">
              {!all && (
                <>
                  <button type="button" aria-label="Previous card" onClick={() => flip(-1)} disabled={at === 0} className="hidden size-11 place-items-center rounded-full bg-white text-lg font-black shadow-[0_6px_20px_rgb(11_11_11/0.08)] transition hover:scale-110 disabled:opacity-30 disabled:hover:scale-100 md:grid">
                    ←
                  </button>
                  <button type="button" aria-label="Next card" onClick={() => flip(1)} disabled={at >= items.length - 1} className="hidden size-11 place-items-center rounded-full bg-ink text-lg font-black text-white transition hover:scale-110 disabled:opacity-30 disabled:hover:scale-100 md:grid">
                    →
                  </button>
                </>
              )}
              <button
                type="button"
                aria-expanded={all}
                onClick={() => {
                  if (all) wrap.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  setAll((v) => !v);
                }}
                className="rounded-full bg-white px-4 py-2.5 text-[11px] font-black tracking-[.2em] whitespace-nowrap uppercase shadow-[0_6px_20px_rgb(11_11_11/0.08)] transition-colors hover:bg-ink hover:text-white"
              >
                {all ? 'Show as row' : `See all ${items.length}`}
              </button>
            </div>
          </div>
        </div>
        <div
          ref={row}
          onScroll={all ? undefined : onRowScroll}
          data-cursor={all ? undefined : 'Drag'}
          className={all ? 'mt-8' : 'no-scrollbar mt-8 snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth scroll-pl-5 md:scroll-pl-28 md:[mask-image:linear-gradient(90deg,transparent_0,#000_110px,#000_calc(100%-40px),transparent)]'}
        >
          <div ref={track} key={`${g.id}-${all}`} className={all ? 'grid grid-cols-1 gap-4 px-5 pb-4 sm:grid-cols-2 md:gap-6 md:pr-12 md:pl-28 lg:grid-cols-3' : 'flex w-max gap-4 px-5 pb-4 md:gap-6 md:pl-28'}>
            {items.map((h, i) => {
              const bg = TINTS[i % TINTS.length]!;
              const dark = bg === '#5b3df5' || bg === '#0b0b0b';
              const icon = icons[i % icons.length]!;
              return (
                // Still frame reads the hover; only the card inside lifts (no edge flicker).
                <div key={h} data-cursor="Open" className={`group shrink-0 snap-start ${all ? 'w-full' : 'w-[72vw] sm:w-[300px] md:w-[min(30vw,380px)]'}`}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={`${h}. Open for everything it does`}
                  onClick={(e) => setOpened({ i, el: e.currentTarget })}
                  className={`block w-full rounded-[32px] text-left outline-none focus-visible:ring-4 focus-visible:ring-indigo/40 ${opened?.i === i ? 'opacity-0' : ''}`}
                >
                <article
                  style={{ background: bg, animationDelay: `${i * 60}ms` }}
                  className={`relative flex aspect-[0.82] w-full animate-[rise_.6s_cubic-bezier(.16,1,.3,1)_both] flex-col justify-between overflow-hidden rounded-[32px] p-6 transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-y-2 ${
                    dark ? 'text-white' : 'text-ink'
                  }`}
                >
                  <span aria-hidden className={`pointer-events-none absolute -right-10 -bottom-10 size-48 rounded-full blur-2xl transition-transform duration-700 group-hover:scale-150 ${dark ? 'bg-white/10' : 'bg-indigo/20'}`} />
                  <div className="relative flex items-start justify-between">
                    <span className={`text-[12px] font-black tracking-[.3em] ${dark ? 'text-white/50' : 'text-ink/40'}`}>{String(i + 1).padStart(2, '0')}</span>
                    {visuals[i] && <span className="text-3xl transition-transform duration-500 group-hover:scale-125 group-hover:-rotate-12">{icon}</span>}
                  </div>
                  <div className="relative my-4 grid flex-1 place-items-center">{visuals[i] ?? <GenericVisual icon={icon} />}</div>
                  <p className="relative text-[clamp(22px,2.1vw,30px)] leading-[1.02] font-black tracking-[-.01em] [font-stretch:112%]">{h}</p>
                  <span
                    aria-hidden
                    className={`absolute right-5 bottom-5 grid size-9 place-items-center rounded-full text-lg font-black transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:scale-110 group-hover:rotate-90 ${dark ? 'bg-white text-ink' : 'bg-ink text-white'}`}
                  >
                    +
                  </span>
                </article>
                </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {opened && (
        <CardPanel
          key={`${g.id}-${opened.i}`}
          from={opened.el}
          n={opened.i}
          total={items.length}
          title={items[opened.i]!}
          details={g.details?.[opened.i]}
          visual={visuals[opened.i] ?? <GenericVisual icon={icons[opened.i % icons.length]!} />}
          icon={icons[opened.i % icons.length]!}
          bg={TINTS[opened.i % TINTS.length]!}
          guide={g}
          onClose={() => setOpened(null)}
        />
      )}
    </section>
  );
}

/**
 * An opened card (ADR 0057): the panel grows out of the card it was tapped on, the list of
 * everything it does rises in, and it shrinks back into the card on close. Esc, the backdrop
 * or × closes it. Reduced motion: a plain fade.
 */
function CardPanel({ from, n, total, title, details, visual, icon, bg, guide, onClose }: { from: HTMLElement; n: number; total: number; title: string; details: readonly string[] | undefined; visual: ReactNode; icon: string; bg: string; guide: ReelGuide; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const dark = bg === '#5b3df5' || bg === '#0b0b0b';
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** The card's box as a transform on the panel: where the panel starts and ends.
   *  Measures the panel's real box, so any running animation is stopped first. */
  const cardTransform = () => {
    const el = panel.current!;
    el.getAnimations().forEach((a) => a.cancel());
    const a = from.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    return `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
  };

  useLayoutEffect(() => {
    holdScroll(true);
    const el = panel.current;
    if (el) {
      if (reduced()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      else el.animate([{ transform: cardTransform(), borderRadius: '32px' }, { transform: 'none', borderRadius: '36px' }], { duration: 620, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    const fade = shade.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'both' });
    closeBtn.current?.focus({ preventScroll: true });
    return () => {
      // React may run this twice in development: drop the first run's animations so the second measures cleanly.
      el?.getAnimations().forEach((a) => a.cancel());
      fade?.cancel();
      holdScroll(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const el = panel.current;
    const done = () => {
      onClose();
      from.focus({ preventScroll: true });
    };
    if (!el || reduced()) return done();
    el.querySelector<HTMLElement>('[data-body]')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
    shade.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' });
    // Start from wherever the panel is right now (it may still be opening), so it never jumps.
    const now = getComputedStyle(el).transform;
    const target = cardTransform();
    el.animate([{ transform: now === 'none' ? 'none' : now, borderRadius: '36px' }, { transform: target, borderRadius: '32px' }], { duration: 460, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }).onfinish = done;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div ref={shade} onClick={close} className="absolute inset-0 bg-ink/45 backdrop-blur-md" />
      <div
        ref={panel}
        data-lenis-prevent
        style={{ background: bg }}
        className={`relative max-h-[88vh] w-full max-w-[620px] origin-top-left overflow-y-auto overscroll-contain rounded-[36px] shadow-[0_40px_120px_rgb(11_11_11/0.45)] ${dark ? 'text-white' : 'text-ink'}`}
      >
        <div data-body className="animate-[fadeIn_.45s_ease-out_.18s_both] p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <span className={`text-[12px] font-black tracking-[.3em] ${dark ? 'text-white/55' : 'text-ink/45'}`}>
              {String(n + 1).padStart(2, '0')} / {String(total).padStart(2, '0')} · {guide.emoji} {guide.name}
            </span>
            <button
              ref={closeBtn}
              type="button"
              onClick={close}
              aria-label="Close"
              className={`grid size-10 shrink-0 place-items-center rounded-full text-xl font-black transition-transform duration-300 hover:rotate-90 ${dark ? 'bg-white text-ink' : 'bg-ink text-white'}`}
            >
              ×
            </button>
          </div>
          <div className="relative mt-4 grid h-44 place-items-center overflow-hidden rounded-[26px] bg-white/10 sm:h-52">
            <span aria-hidden className={`pointer-events-none absolute -right-8 -bottom-10 size-48 rounded-full blur-2xl ${dark ? 'bg-white/10' : 'bg-indigo/20'}`} />
            <div className="relative grid w-full scale-[.9] place-items-center">{visual}</div>
          </div>
          <h4 className="mt-6 flex items-start gap-3 text-[clamp(24px,4.4vw,34px)] leading-[1.02] font-black tracking-[-.01em] [font-stretch:112%]">
            <span className="text-[.9em]">{icon}</span>
            <span>{title}</span>
          </h4>
          {details && details.length > 0 ? (
            <ul className="mt-6 space-y-2.5">
              {details.map((d, i) => (
                <li
                  key={d}
                  style={{ animationDelay: `${260 + i * 70}ms` }}
                  className={`flex animate-[rise_.55s_cubic-bezier(.16,1,.3,1)_both] items-start gap-3 rounded-2xl px-4 py-3 text-[15px] leading-snug font-semibold ${dark ? 'bg-white/10' : 'bg-white/55'}`}
                >
                  <span aria-hidden className={`mt-[.15em] grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-black ${dark ? 'bg-white text-ink' : 'bg-ink text-white'}`}>
                    ✓
                  </span>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`mt-6 rounded-2xl px-4 py-3 text-sm font-semibold ${dark ? 'bg-white/10' : 'bg-white/55'}`}>Coming in Phase {guide.phase}. The full list lands when {guide.name} does.</p>
          )}
          {guide.live && guide.href && (
            <Link
              href={guide.href}
              className={`mt-6 inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-black tracking-[.2em] uppercase transition-transform duration-300 hover:-translate-y-0.5 ${dark ? 'bg-white text-ink' : 'bg-ink text-white'}`}
            >
              Try it with {guide.name} →
            </Link>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

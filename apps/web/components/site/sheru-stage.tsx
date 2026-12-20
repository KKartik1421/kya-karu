'use client';

/**
 * Hero + story on one scroll-driven stage (design 1, ADR 0035). A sticky scene sits behind both,
 * with Sheru (the lion, ADR 0036) in it:
 *
 * - Desktop: `sheru-orbit.mp4` (every frame a keyframe) is scrubbed by the scroll: Sheru walks up,
 *   winks and waves as panel 01 talks, then turns and walks off in profile for panel 02.
 *   Scrolling up plays it backwards. The frame slides left / right to make room for each panel.
 * - Phones: a small looping clip (`sheru-walk-sm.mp4`), so mobile data isn't spent on scrubbing.
 * - prefers-reduced-motion: the still poster, panels shown, nothing moves.
 *
 * To swap in a better clip, replace the files in public/mascots (docs/design/02-mascot.md).
 */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { jumpNext } from './site-motion';

export const SHERU_MEDIA = {
  scrub: '/mascots/sheru-orbit.mp4',
  scrubSm: '/mascots/sheru-orbit-sm.mp4',
  loop: '/mascots/sheru-walk-sm.mp4',
  poster: '/mascots/sheru-poster.webp',
} as const;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const QUESTIONS = ['Aaj class jaun ya nahi?', 'Kitne bunk bache hain?', 'Exams kab khatam honge?', 'Ghar ki ticket kab book karun?', 'Sir aaj aaye hi nahi 😑', 'Kal DBMS skip kar sakta hoon?'];
const BUBBLES = ['Aaj DBMS skip kar sakta hai. 6 bunk bache hain 😎', 'OS 74% pe hai. Uth ja, aaj jaana padega ⏰', 'Exams 19 Mar tak. Ticket 20 ki, booking 19 Jan ko khulegi 🎫'];

/** Soft edges so the studio backdrop of the clip melts into the page. */
const FEATHER: React.CSSProperties = {
  maskImage: 'linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent),linear-gradient(180deg,transparent,#000 7%,#000 86%,transparent)',
  maskComposite: 'intersect',
  WebkitMaskImage: 'linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent),linear-gradient(180deg,transparent,#000 7%,#000 86%,transparent)',
  WebkitMaskComposite: 'source-in',
};

/** 'scrub': the clip follows the scroll (big file on wide screens, lighter one on phones). 'still': reduced motion. */
type Mode = 'still' | 'scrub' | 'scrub-sm';

export interface StageGuide {
  readonly name: string;
  readonly emoji: string;
  readonly image?: string | undefined;
}

export interface StagePitch {
  readonly emoji: string;
  readonly name: string;
  readonly pitch: string;
}

export function SheruStage({ squad = [], pitches = [] }: { squad?: readonly StageGuide[]; pitches?: readonly StagePitch[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const story = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLHeadingElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const panels = useRef<(HTMLElement | null)[]>([]);
  const dashes = useRef<(HTMLSpanElement | null)[]>([]);
  const bubble = useRef<HTMLParagraphElement>(null);
  const dashBox = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>('still');
  const [ready, setReady] = useState(false);
  const [q, setQ] = useState(0);

  // Pick the media once we know the screen: Sheru always moves with the scroll (never loops on his
  // own); phones get the lighter clip; reduced motion keeps the still.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setMode(window.innerWidth >= 820 ? 'scrub' : 'scrub-sm');
  }, []);

  // Rotating "aaj ka sawaal"
  useEffect(() => {
    const id = setInterval(() => setQ((n) => (n + 1) % QUESTIONS.length), 2600);
    return () => clearInterval(id);
  }, []);

  // Fit the wordmark to the width (design 1's fitted wordmark).
  useEffect(() => {
    const el = word.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = '100px';
      const w = el.scrollWidth;
      const target = el.parentElement!.clientWidth;
      el.style.fontSize = `${Math.min(100 * (target / w), window.innerHeight * 0.4)}px`;
    };
    fit();
    void document.fonts?.ready.then(fit);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // The scroll-driven scene
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panels.current.forEach((p) => p?.style.setProperty('opacity', '1'));
      return;
    }
    let cur = 0;
    let last = performance.now();
    let raf = 0;
    let bubbleAt = -1;
    // Keep Sheru clear of the hero copy on any width: measure where the copy ends.
    let copyRight = 0;
    let lastBx = NaN;
    const measure = () => {
      copyRight = 0;
      document.querySelectorAll<HTMLElement>('#top [data-copy]').forEach((el) => {
        el.querySelectorAll<HTMLElement>(':scope > *').forEach((c) => {
          const r = c.getBoundingClientRect();
          if (r.width > 0) copyRight = Math.max(copyRight, r.right);
        });
      });
    };
    measure();
    void document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const st = stage.current;
      const sc = story.current;
      if (!st || !sc) return;
      const vh = window.innerHeight;
      const phone = window.innerWidth < 820;
      const r = st.getBoundingClientRect();
      const target = clamp(-r.top / Math.max(1, r.height - vh));
      const dt = Math.min(64, now - last);
      last = now;
      cur += (target - cur) * (1 - (1 - 0.16) ** (dt / 16.7));
      if (Math.abs(target - cur) < 0.0005) cur = target;

      // Wordmark parallax
      if (word.current) word.current.style.transform = `translateY(${-40 * Math.min(1, window.scrollY / vh)}%)`;

      // Story progress and panels (design 1 timings)
      const sr = sc.getBoundingClientRect();
      const p = clamp(-sr.top / Math.max(1, sr.height - vh));
      const a1 = clamp((p - 0.12) / 0.08) * (1 - clamp((p - 0.45) / 0.08));
      const a2 = clamp((p - 0.6) / 0.08);
      [a1, a2].forEach((a, i) => {
        const el = panels.current[i];
        if (!el) return;
        el.style.opacity = String(a);
        el.style.pointerEvents = a > 0.5 ? 'auto' : 'none';
        el.querySelectorAll<HTMLElement>('[data-line]').forEach((line, j) => {
          line.style.transform = `translateY(${(1 - ease(a)) * (105 + j * 20)}%)`;
        });
        const para = el.querySelector<HTMLElement>('[data-para]');
        if (para) para.style.transform = `translateY(${(1 - ease(a)) * 24}px)`;
      });
      if (bubble.current) bubble.current.style.opacity = String(1 - Math.max(a1, a2));
      if (dashBox.current && !phone) dashBox.current.style.left = a1 >= a2 && a1 > 0 ? 'calc(100% - 8vw - min(560px, 40vw))' : '12vw';
      if (dashBox.current) dashBox.current.style.opacity = String(Math.max(a1, a2));
      if (dashes.current[0]) dashes.current[0].style.transform = `scaleX(${clamp((p - 0.12) / 0.36)})`;
      if (dashes.current[1]) dashes.current[1].style.transform = `scaleX(${clamp((p - 0.6) / 0.35)})`;

      // Sheru's bubble changes as the story moves on
      const b = cur < 0.42 ? 0 : cur < 0.7 ? 1 : 2;
      if (b !== bubbleAt && bubble.current) {
        bubbleAt = b;
        bubble.current.textContent = BUBBLES[b]!;
        bubble.current.animate([{ opacity: 0, transform: 'translateY(8px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.16,1,.3,1)' });
      }

      // Where Sheru stands: right of the copy in the hero, left for panel 01, right for panel 02.
      const toward = ease(clamp((cur - 0.1) / 0.28));
      // In the hero he stands just right of the copy (at least 19vw from centre, never off-screen).
      const W = window.innerWidth;
      const half = (vh * (9 / 16) * 0.8 * 0.5) / 2; // the lion fills about half of his 9:16 frame
      const heroX = Math.min(W / 2 - half - 8, Math.max(0.19 * W, copyRight + 16 + half - W / 2));
      const xPx = phone ? 0 : lerp(heroX, -0.21 * W, toward) + lerp(0, 0.42 * W, ease(clamp((cur - 0.64) / 0.1)));
      const y = phone ? lerp(26, 6, toward) : lerp(9, 0, toward);
      const s = phone ? lerp(0.86, 1, toward) : lerp(0.8, 1, toward);
      if (frame.current) {
        frame.current.style.transform = `translate3d(${xPx}px, ${y}vh, 0) scale(${s})`;
        // the bubble never runs off the right edge
        if (!(Math.abs(xPx - lastBx) < 1)) {
          lastBx = xPx;
          frame.current.style.setProperty('--bx', `${Math.round(xPx)}px`);
        }
      }

      // Scrub the clip with the scroll
      const v = video.current;
      if (v && mode !== 'still' && v.readyState >= 1 && v.duration) {
        const want = Math.min(1, cur / 0.85) * (v.duration - 0.05);
        if (!v.seeking && Math.abs(v.currentTime - want) > 1 / 30) v.currentTime = want;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [mode]);

  return (
    <div ref={stage} className="relative">
      {/* The sticky scene behind the hero and the story */}
      <div aria-hidden className="pointer-events-none sticky top-0 z-0 -mb-[100svh] h-svh overflow-hidden">
        <div ref={frame} className="absolute inset-0 flex justify-center will-change-transform">
          <div className="absolute top-[52%] left-1/2 size-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_40%_35%,#a596ff,#5b3df5_45%,transparent_70%)] opacity-30 blur-3xl animate-[breathe_6s_ease-in-out_infinite]" />
          <div className="relative h-full mix-blend-multiply [filter:brightness(1.2)_contrast(1.08)]" style={{ aspectRatio: '9 / 16', ...FEATHER }}>
            {/* still first, so there's never an empty stage */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SHERU_MEDIA.poster} alt="" className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${ready ? 'opacity-0' : 'opacity-100'}`} />
            {mode !== 'still' && (
              <video
                ref={video}
                key={mode}
                src={mode === 'scrub' ? SHERU_MEDIA.scrub : SHERU_MEDIA.scrubSm}
                muted
                playsInline
                preload="auto"
                onLoadedData={(e) => {
                  // iPhone Safari only paints seeked frames after the video has played once.
                  const el = e.currentTarget;
                  void el
                    .play()
                    .then(() => el.pause())
                    .catch(() => {});
                  setReady(true);
                  document.dispatchEvent(new Event('kk:sheru-ready'));
                }}
                className={`absolute inset-0 size-full object-cover transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
              />
            )}
          </div>
          <p
            ref={bubble}
            className="absolute top-[9%] left-[calc(50%+min(13vh,24vw))] w-max max-w-[max(150px,min(280px,calc(50vw-min(13vh,24vw)-var(--bx,0px)-16px)))] max-md:top-[8%] max-md:right-4 max-md:left-auto max-md:max-w-[48vw] max-md:text-[12px] rounded-[20px] rounded-bl-md bg-white px-4 py-2.5 text-[13px] leading-snug font-bold text-ink shadow-[0_14px_34px_rgb(11_11_11/0.12)]"
          >
            {BUBBLES[0]}
          </p>
        </div>
      </div>

      {/* Hero */}
      <section id="top" className="relative z-10 flex h-svh min-h-[560px] flex-col overflow-hidden px-5 pt-5 md:pr-10 md:pl-28">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 rounded-full bg-white/45 px-3 py-2 text-[10px] font-bold tracking-[.25em] text-ink uppercase backdrop-blur">
            <span className="size-2 rounded-full bg-skip animate-pulse" /> Phase 1 live
          </span>
          <span className="hidden text-[13px] font-bold tracking-[.02em] uppercase [font-stretch:108%] lg:block">For every hosteler</span>
          <Link
            href="/home"
            className="group flex items-center gap-3 rounded-full bg-white/45 py-1.5 pr-1.5 pl-5 text-[12px] font-bold tracking-wider uppercase backdrop-blur transition-colors hover:bg-white/80"
          >
            Open the app
            <span className="grid size-8 place-items-center rounded-full bg-ink text-white transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:rotate-45 group-hover:bg-indigo">↗</span>
          </Link>
        </div>

        <div className="mt-[4vh] w-full">
          <h1 ref={word} aria-label="KYA KARU?" className="origin-top-left text-[18vw] leading-[.86] font-black tracking-[-.035em] whitespace-nowrap uppercase [font-stretch:125%] will-change-transform">
            {'KYA KARU'.split('').map((c, i) => (
              <span key={i} aria-hidden style={{ animationDelay: `${250 + i * 55}ms` }} className="inline-block animate-[wordIn_1.1s_cubic-bezier(.16,1,.3,1)_both]">
                {c === ' ' ? '\u00a0' : c}
              </span>
            ))}
            <span aria-hidden style={{ animationDelay: '750ms' }} className="inline-block text-indigo animate-[wordIn_1.1s_cubic-bezier(.16,1,.3,1)_both]">
              ?
            </span>
          </h1>
        </div>

        <div data-copy className="mt-6 grid max-w-xl grid-cols-1 gap-4 text-[clamp(13px,1.15vw,17px)] leading-[1.22] font-semibold uppercase [font-stretch:104%] sm:grid-cols-2">
          <p className="font-dev normal-case">
            <Mask d={850}>
              <b className="text-[1.25em] font-extrabold">College में हूँ,</b>
            </Mask>
            <Mask d={920}>
              <b className="text-[1.25em] font-extrabold">अब क्या करूँ?</b>
            </Mask>
            <Mask d={990}>
              <span className="font-sans uppercase">
                Don&apos;t know? <b className="font-black text-indigo">Ask Sheru.</b>
              </span>
            </Mask>
          </p>
          <p className="max-xl:hidden">
            <Mask d={1060}>One app for</Mask>
            <Mask d={1130}>
              <b className="font-black">hostel life:</b> bunks,
            </Mask>
            <Mask d={1200}>exams, trips home</Mask>
          </p>
        </div>

        {/* Phones: the same idea as a chip row, so Sheru still has room */}
        {pitches.length > 0 && (
          <div style={{ animationDelay: '1250ms' }} className="mt-3 animate-[rise_.9s_cubic-bezier(.16,1,.3,1)_both] md:hidden">
            <p className="text-[10px] font-black tracking-[.22em] text-indigo uppercase">Not just attendance. A whole squad:</p>
            <p className="mt-1.5 flex flex-wrap gap-1">
              {pitches.map((p) => (
                <span key={p.name} className="rounded-full bg-white/60 px-2 py-0.5 text-[11px] font-black backdrop-blur">
                  {p.emoji} {p.name}
                </span>
              ))}
            </p>
          </div>
        )}
        {/* Not just an attendance app: the whole squad in a few lines (from the registry, ADR 0011) */}
        {pitches.length > 0 && (
          <div data-copy className="mt-[3.5vh] max-w-[min(600px,42vw)] max-md:hidden">
            <Mask d={1250}>
              <span className="text-[11px] font-black tracking-[.3em] text-indigo uppercase">Not just an attendance app →</span>
            </Mask>
            <p
              style={{ animationDelay: '1350ms' }}
              className="mt-2 text-[clamp(13px,1.05vw,16px)] leading-[1.5] text-[#55514b] animate-[rise_.9s_cubic-bezier(.16,1,.3,1)_both]"
            >
              {pitches.map((p, i) => (
                <span key={p.name}>
                  <b className="font-black whitespace-nowrap text-ink">
                    {p.emoji} {p.name}
                  </b>{' '}
                  {p.pitch}
                  {i < pitches.length - 2 ? ', ' : i === pitches.length - 2 ? ' and ' : '. '}
                </span>
              ))}
              <b className="font-black text-ink">🦁 Sheru</b> runs the squad. One app for all of hostel life.
            </p>
          </div>
        )}

        <div className="mt-auto flex items-end justify-between gap-4 pb-6">
          <p className="max-w-[60vw] truncate rounded-full bg-ink px-4 py-2 text-[12px] font-bold whitespace-nowrap text-white max-md:ml-auto md:text-[13px]" aria-live="polite">
            <span className="text-white/50">Aaj ka sawaal · </span>
            <span key={q} className="inline-block animate-[dropIn_.5s_cubic-bezier(.16,1,.3,1)_both]">
              {QUESTIONS[q]}
            </span>
          </p>
          <button type="button" onClick={jumpNext} className="hidden items-center gap-3 text-[10px] font-bold tracking-[.3em] whitespace-nowrap text-mute uppercase lg:flex">
            Press
            <span className="rounded-lg bg-ink px-7 py-2 text-[12px] tracking-[.25em] text-white shadow-[0_3px_0_#000,0_6px_14px_rgb(0_0_0/0.18)] transition-transform active:translate-y-[3px] active:shadow-none">
              Space
            </span>
            to jump
          </button>
          <span className="hidden items-center gap-2 text-[11px] font-bold tracking-[.3em] whitespace-nowrap uppercase lg:flex">
            Sheru · 001
            <svg width="46" height="8" viewBox="0 0 46 8" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
              <path d="M1 4h44M40 1l4 3-4 3" pathLength={46} strokeDasharray="46" className="animate-[dash_2.4s_cubic-bezier(.6,0,.2,1)_1.6s_infinite]" />
            </svg>
          </span>
        </div>
      </section>

      {/* Story: pinned while Sheru keeps walking */}
      <section ref={story} id="story" className="relative z-10 h-[300svh]">
        <div className="sticky top-0 h-svh overflow-hidden">
          <StoryPanel refFn={(el) => (panels.current[0] = el)} n="01" lines={['Not an AI lab.', 'Just a senior.']} side="right">
            KYA KARU is the senior who already did the maths: how many classes you can bunk, when exams end, when to book the train home. In your pocket, in{' '}
            <b className="text-indigo">Hinglish</b>.
          </StoryPanel>
          <StoryPanel refFn={(el) => (panels.current[1] = el)} n="02" lines={['Meet the', 'squad.']} side="left">
            Every part of hostel life gets its own guide. <b className="text-indigo">Sheru</b> leads, Bunty runs attendance right now, and money, study, your future, food and
            wellbeing are on the way.
            <span className="mt-5 flex items-center">
              {squad.map((g, i) => (
                <span
                  key={g.name}
                  title={g.name}
                  style={{ zIndex: squad.length - i }}
                  className="-ml-2 grid size-12 place-items-center overflow-hidden rounded-full bg-bone-2 text-2xl shadow-[0_6px_16px_rgb(60_52_44/0.18)] ring-[3px] ring-bone transition-transform duration-300 first:ml-0 hover:z-50 hover:-translate-y-2 hover:scale-110"
                >
                  {g.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={g.image} alt={g.name} className="size-full object-cover object-[50%_12%]" />
                  ) : (
                    g.emoji
                  )}
                </span>
              ))}
            </span>
          </StoryPanel>
          <div ref={dashBox} style={{ opacity: 0 }} className="absolute bottom-[14vh] left-5 flex gap-2 transition-[left] duration-500 md:left-[12vw]">
            {[0, 1].map((i) => (
              <span key={i} className="block h-0.5 w-12 overflow-hidden rounded bg-line">
                <span ref={(el) => void (dashes.current[i] = el)} className="block h-full origin-left scale-x-0 bg-ink" />
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function Mask({ children, d }: { children: React.ReactNode; d: number }) {
  return (
    <span className="block overflow-hidden">
      <span style={{ animationDelay: `${d}ms` }} className="block animate-[lineUp_.9s_cubic-bezier(.16,1,.3,1)_both]">
        {children}
      </span>
    </span>
  );
}

function StoryPanel({ refFn, n, lines, side, children }: { refFn: (el: HTMLElement | null) => void; n: string; lines: string[]; side: 'left' | 'right'; children: React.ReactNode }) {
  return (
    <article
      ref={refFn}
      style={{ opacity: 0 }}
      className={`absolute inset-x-5 bottom-[12vh] rounded-[28px] bg-bone/85 p-5 backdrop-blur-md md:inset-x-auto md:top-[30vh] md:bottom-auto md:w-[min(560px,40vw)] md:rounded-none md:bg-transparent md:p-0 md:backdrop-blur-none ${
        side === 'right' ? 'md:right-[8vw]' : 'md:left-[12vw]'
      }`}
    >
      <p className="text-[11px] font-medium tracking-[.35em] text-mute [font-stretch:125%]">{n} /</p>
      <h2 className="mt-4 text-[clamp(30px,3.4vw,52px)] leading-[.92] font-black tracking-[-.025em] uppercase [font-stretch:125%]">
        {lines.map((l) => (
          <span key={l} className="block overflow-hidden pb-[.04em]">
            <span data-line className="block">
              {l}
            </span>
          </span>
        ))}
      </h2>
      <p data-para className="mt-5 max-w-[34ch] text-[clamp(14px,1.1vw,16px)] leading-[1.4] text-[#55514b]">
        {children}
      </p>
    </article>
  );
}

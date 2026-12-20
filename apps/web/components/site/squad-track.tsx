'use client';

/**
 * The squad as character cards (design 1's partner carousel): drag to scroll, drifts on its own
 * until you touch it, cards go from grey to full colour on hover with their list sliding up.
 * Cards come from the feature registry (ADR 0011).
 */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export interface SquadCard {
  readonly id: string;
  readonly emoji: string;
  readonly name: string;
  readonly animal: string;
  readonly role: string;
  readonly tagline: string;
  readonly highlights: readonly string[];
  readonly badge: string;
  readonly live: boolean;
  readonly href?: string;
  readonly tint: string;
  /** A rendered picture of the guide; the emoji stands in until there is one. */
  readonly image?: string;
  /** A short loop that plays while the card is hovered (or tapped). */
  readonly loop?: string;
  readonly poster?: string;
}

export function SquadTrack({ cards }: { cards: readonly SquadCard[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let drifting = !reduce;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const stop = () => (drifting = false);
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = now - last;
      last = now;
      if (!drifting) return;
      acc += dt * 0.03;
      if (acc >= 1) {
        const step = Math.floor(acc);
        acc -= step;
        el.scrollLeft = el.scrollLeft + step >= el.scrollWidth - el.clientWidth - 1 ? 0 : el.scrollLeft + step;
      }
    };
    raf = requestAnimationFrame(tick);

    // Drag to scroll with the mouse
    let down = false;
    let startX = 0;
    let startLeft = 0;
    let moved = false;
    const onDown = (e: PointerEvent) => {
      stop();
      if (e.pointerType !== 'mouse') return;
      down = true;
      moved = false;
      startX = e.clientX;
      startLeft = el.scrollLeft;
      el.classList.add('cursor-grabbing');
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      el.scrollLeft = startLeft - dx;
    };
    const onUp = () => {
      down = false;
      el.classList.remove('cursor-grabbing');
    };
    const onClick = (e: MouseEvent) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onScroll = () => {
      const max = el.scrollWidth - el.clientWidth;
      const visible = el.clientWidth / el.scrollWidth;
      setProgress(visible + (1 - visible) * (max > 0 ? el.scrollLeft / max : 0));
    };
    onScroll();
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('click', onClick, true);
    el.addEventListener('wheel', stop, { passive: true });
    el.addEventListener('touchstart', stop, { passive: true });
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('click', onClick, true);
      el.removeEventListener('wheel', stop);
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div>
      <div
        ref={track}
        data-lenis-prevent-wheel=""
        data-cursor="Drag"
        className="no-scrollbar flex cursor-grab gap-4 overflow-x-auto px-5 pt-7 pb-2 select-none md:gap-5 md:pr-12 md:pl-28"
      >
        {[...cards, ...cards].map((c, i) => (
          <Card key={`${c.id}-${i}`} c={c} dup={i >= cards.length} />
        ))}
      </div>
      <div className="mx-5 mt-10 h-0.5 rounded bg-line md:mr-12 md:ml-28">
        <div className="h-full rounded bg-ink transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>
    </div>
  );
}

function Card({ c, dup }: { c: SquadCard; dup: boolean }) {
  const body = (
    <>
      <div className={`absolute inset-0 transition-all duration-1000 ease-[cubic-bezier(.16,1,.3,1)] [filter:grayscale(.85)] group-hover:[filter:none] ${c.loop ? '' : 'group-hover:scale-[1.06]'} max-md:[filter:grayscale(.2)]`} style={{ background: c.tint }}>
        {c.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={c.image}
            alt=""
            draggable={false}
            className={`absolute inset-x-0 top-[4%] mx-auto h-[92%] object-contain object-top drop-shadow-[0_20px_18px_rgb(0_0_0/0.25)] transition duration-500 ${
              c.loop ? 'group-hover:opacity-0 motion-reduce:group-hover:opacity-100' : 'group-hover:-translate-y-2 group-hover:scale-105'
            }`}
          />
        ) : (
          <span className="absolute top-[16%] left-1/2 -translate-x-1/2 text-[110px] leading-none drop-shadow-[0_20px_18px_rgb(0_0_0/0.25)] transition-transform duration-700 group-hover:-translate-y-2 group-hover:-rotate-6">
            {c.emoji}
          </span>
        )}
        {c.loop && (
          <video
            src={c.loop}
            muted
            loop
            playsInline
            preload="none"
            poster={c.poster}
            className="absolute inset-0 z-10 size-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:hidden"
          />
        )}
      </div>
      <span className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-[10px] font-black tracking-[.2em] uppercase ${c.live ? 'bg-indigo text-white' : 'bg-white/70 text-ink'}`}>
        {c.badge}
      </span>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/45 to-transparent p-4 pt-16 text-white">
        <p className="text-[10px] font-medium tracking-[.25em] text-white/70 uppercase">{c.animal}</p>
        <p className="text-2xl leading-none font-black uppercase [font-stretch:120%]">{c.name}</p>
        <p className="mt-1 text-[13px] font-bold">{c.role}</p>
        <div className="grid grid-rows-[0fr] transition-all duration-500 ease-[cubic-bezier(.16,1,.3,1)] group-hover:grid-rows-[1fr] max-md:grid-rows-[1fr]">
          <ul className="overflow-hidden text-[12px] leading-snug text-white/85">
            <li className="pt-2 text-white/70 italic">{c.tagline}</li>
            {c.highlights.slice(0, 3).map((h) => (
              <li key={h} className="mt-1.5 flex gap-1.5">
                <span className="text-[#b5a8ff]">✳</span>
                {h}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
  const play = (e: React.SyntheticEvent<HTMLElement>) => void e.currentTarget.querySelector('video')?.play().catch(() => {});
  const stop = (e: React.SyntheticEvent<HTMLElement>) => {
    const v = e.currentTarget.querySelector('video');
    if (v) {
      v.pause();
      v.currentTime = 0;
    }
  };
  const cls = 'group relative aspect-[0.78] w-[260px] shrink-0 overflow-hidden rounded-[6px] bg-[#cfcbc5] md:w-[280px]';
  return c.href ? (
    <Link href={c.href} onMouseEnter={play} onMouseLeave={stop} onTouchStart={play} aria-hidden={dup || undefined} tabIndex={dup ? -1 : undefined} className={cls} draggable={false}>
      {body}
    </Link>
  ) : (
    <article onMouseEnter={play} onMouseLeave={stop} onTouchStart={play} aria-hidden={dup || undefined} className={cls}>
      {body}
    </article>
  );
}

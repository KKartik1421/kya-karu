'use client';

/**
 * Website effects layer (ADR 0035, attraction first ADR 0012). One rAF loop drives:
 * - a custom pointer: an ink arrow whose tip sits exactly on the mouse, swings a little with
 *   speed, turns indigo and grows over anything clickable, and trails a label pill over things
 *   marked `data-cursor="Drag"` etc. Mouse/trackpad only; touch keeps the normal behaviour.
 *   (A round cursor is saved for the future About page.)
 * - magnetic pull on `data-magnetic` elements: only the nearest one moves, and never far enough
 *   to touch its neighbour,
 * - 3D tilt on `data-tilt` elements following the pointer,
 * - count-up on `data-count="78"` once it scrolls into view,
 * - a thin indigo scroll-progress line at the top.
 * Everything is skipped with prefers-reduced-motion (numbers are shown as they are).
 */
import { useEffect, useRef } from 'react';

const MAX_PULL_X = 9;
const MAX_PULL_Y = 7;

export function SiteFx() {
  const arrow = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(pointer: fine)').matches;
    const root = document.documentElement;

    // Count-up numbers
    const counted = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting || counted.has(e.target)) continue;
          counted.add(e.target);
          const el = e.target as HTMLElement;
          const to = Number(el.dataset.count);
          if (reduce || !Number.isFinite(to)) continue;
          const start = performance.now();
          const step = (now: number) => {
            const t = Math.min(1, (now - start) / 1400);
            el.textContent = String(Math.round(to * (1 - (1 - t) ** 4)));
            if (t < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      },
      { threshold: 0.6 },
    );
    document.querySelectorAll('[data-count]').forEach((el) => {
      if (!reduce) el.textContent = '0';
      io.observe(el);
    });

    if (reduce) return () => io.disconnect();

    if (fine) root.classList.add('fx-cursor');
    let mx = -100;
    let my = -100;
    let px = -100;
    let py = -100;
    let lastX = -100;
    let swing = 0;
    let scale = 1;
    let want = 1;
    let raf = 0;
    let hover: HTMLElement | null = null;
    let pulled: HTMLElement | null = null;
    // Measure buttons and tilt cards only when the mouse or the page moved (keeps idle frames free).
    let dirty = true;
    let lastScroll = window.scrollY;
    let mags: HTMLElement[] = [];
    let tilts: HTMLElement[] = [];
    let listedAt = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX;
      my = e.clientY;
      dirty = true;
      const t = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-cursor], a, button, [role="button"]') ?? null;
      if (t !== hover) {
        hover = t;
        const text = t?.dataset.cursor ?? '';
        if (label.current) label.current.textContent = text;
        want = t && !text ? 1.18 : 1;
        arrow.current?.classList.toggle('is-on', !!t);
        pill.current?.classList.toggle('is-on', !!text);
      }
    };
    const onDown = () => arrow.current?.classList.add('is-down');
    const onUp = () => arrow.current?.classList.remove('is-down');
    const onLeave = () => {
      mx = my = -100;
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      // progress line
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
      if (!fine) return;
      if (window.scrollY !== lastScroll) {
        lastScroll = window.scrollY;
        dirty = true;
      }

      // pointer: tip on the mouse, a small swing from horizontal speed
      const vx = mx - lastX;
      lastX = mx;
      swing += (Math.max(-18, Math.min(18, vx * 1.2)) - swing) * 0.15;
      scale += (want - scale) * 0.25;
      if (arrow.current) arrow.current.style.transform = `translate3d(${mx}px, ${my}px, 0) rotate(${swing}deg) scale(${scale})`;
      px += (mx - px) * 0.2;
      py += (my - py) * 0.2;
      if (pill.current) pill.current.style.transform = `translate3d(${px + 22}px, ${py + 22}px, 0)`;

      if (!dirty) return;
      dirty = false;
      const now = performance.now();
      if (now - listedAt > 1000) {
        listedAt = now;
        mags = [...document.querySelectorAll<HTMLElement>('[data-magnetic]')];
        tilts = [...document.querySelectorAll<HTMLElement>('[data-tilt]')];
      }
      // magnetic buttons: only the nearest one within reach moves
      let best: HTMLElement | null = null;
      let bestD = Infinity;
      let bdx = 0;
      let bdy = 0;
      mags.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        const dx = mx - (r.left + r.width / 2);
        const dy = my - (r.top + r.height / 2);
        // distance from the button's edge, so a long button isn't favoured
        const ex = Math.max(0, Math.abs(dx) - r.width / 2);
        const ey = Math.max(0, Math.abs(dy) - r.height / 2);
        const d = Math.hypot(ex, ey);
        if (d < 36 && d < bestD) {
          best = el;
          bestD = d;
          bdx = dx;
          bdy = dy;
        }
      });
      if (pulled && pulled !== best) pulled.style.transform = '';
      pulled = best;
      if (best) {
        const tx = Math.max(-MAX_PULL_X, Math.min(MAX_PULL_X, bdx * 0.12));
        const ty = Math.max(-MAX_PULL_Y, Math.min(MAX_PULL_Y, bdy * 0.2));
        (best as HTMLElement).style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      }

      // tilt cards
      tilts.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        const tx = Math.max(-1, Math.min(1, (mx - (r.left + r.width / 2)) / (r.width / 2 + 200)));
        const ty = Math.max(-1, Math.min(1, (my - (r.top + r.height / 2)) / (r.height / 2 + 200)));
        el.style.transform = `perspective(1200px) rotateY(${tx * 10}deg) rotateX(${-ty * 8}deg)`;
      });
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    document.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      root.classList.remove('fx-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px]">
        <div ref={bar} className="h-full origin-left scale-x-0 bg-gradient-to-r from-indigo via-[#8f7bff] to-indigo" />
      </div>
      <div aria-hidden className="fx-only pointer-events-none fixed top-0 left-0 z-[80] hidden">
        {/* label pill, trails the pointer */}
        <div ref={pill} className="fx-pill absolute top-0 left-0 will-change-transform">
          <span ref={label} className="block rounded-full bg-indigo px-3 py-1.5 text-[11px] font-black tracking-[.18em] whitespace-nowrap text-white uppercase shadow-[0_8px_20px_rgb(91_61_245/0.35)]" />
        </div>
        {/* the pointer: tip at (0,0) */}
        <div ref={arrow} className="fx-arrow absolute top-0 left-0 origin-top-left will-change-transform">
          <svg width="26" height="30" viewBox="0 0 26 30" className="-translate-x-[3px] -translate-y-[2px] drop-shadow-[0_4px_8px_rgb(11_11_11/0.25)]">
            <path
              d="M3 2.5 L3 24.5 Q3 26.2 4.6 25.3 L9.6 21.2 L13.4 28 Q14.2 29.3 15.5 28.6 L17.6 27.5 Q18.9 26.8 18.1 25.5 L14.4 18.8 L21.6 18.4 Q23.4 18.2 22.1 16.9 L4.8 1.6 Q3 0.2 3 2.5 Z"
              className="fx-arrow-fill"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </>
  );
}

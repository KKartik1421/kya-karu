'use client';

/**
 * The tilted question strip (ADR 0035). It drifts on its own, speeds up and skews with the scroll
 * speed, and runs the other way when you scroll up. Reduced motion: a still strip.
 */
import { useEffect, useRef } from 'react';

export function VelocityMarquee({ items }: { items: readonly string[] }) {
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let x = 0;
    let dir = -1;
    let vel = 0;
    let lastY = window.scrollY;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const el = track.current;
      if (!el) return;
      const dt = Math.min(50, now - last);
      last = now;
      const dy = window.scrollY - lastY;
      lastY = window.scrollY;
      if (dy !== 0) dir = dy > 0 ? -1 : 1;
      vel += (Math.min(60, Math.abs(dy)) - vel) * 0.12;
      x += dir * (0.06 + vel * 0.02) * dt;
      const half = el.scrollWidth / 2;
      if (half > 0) x = ((x % half) - half) % half;
      el.style.transform = `translate3d(${x}px,0,0) skewX(${-dir * Math.min(14, vel * 0.5)}deg)`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const row = [...items, ...items];
  return (
    <div aria-hidden className="relative z-10 -my-2 -rotate-2 overflow-hidden bg-ink py-4 text-white">
      <div ref={track} className="flex w-max gap-8 text-[clamp(18px,2.2vw,30px)] font-black whitespace-nowrap uppercase will-change-transform [font-stretch:120%]">
        {[...row, ...row].map((q, i) => (
          <span key={i} className="flex items-center gap-8">
            {q}
            <span className="text-indigo">✳</span>
          </span>
        ))}
      </div>
    </div>
  );
}

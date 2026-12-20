'use client';

/**
 * Opening curtain (ADR 0035): ink screen with a counter 00 → 100 that follows the page and Sheru's
 * video loading (at least 1.1 s, at most 2.6 s), then an indigo layer and the ink layer wipe up and
 * the hero's own entrance plays. Once per browser tab session; skipped with reduced motion.
 */
import { useEffect, useRef, useState } from 'react';

const LINES = ['Bunks counted', 'Holidays loaded', 'Squad assembled', 'Chai ready'];

export function SiteIntro() {
  const [phase, setPhase] = useState<'on' | 'out' | 'done'>('on');
  const num = useRef<HTMLSpanElement>(null);
  const [line, setLine] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    const seen = sessionStorage.getItem('kk:intro') === '1';
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.remove('site-intro');
      setPhase('done');
      return;
    }
    root.classList.add('site-intro');
    let loaded = document.readyState === 'complete';
    let videoReady = false;
    const onLoad = () => (loaded = true);
    window.addEventListener('load', onLoad);
    const onVideo = () => (videoReady = true);
    document.addEventListener('kk:sheru-ready', onVideo);

    const start = performance.now();
    let shown = 0;
    let raf = 0;
    const tick = (now: number) => {
      const t = now - start;
      // Where we're allowed to go: up to 70 while loading, 100 once the page and video are in.
      const cap = (loaded ? 80 : 60) + (videoReady ? 20 : 0);
      const target = t > 2600 ? 100 : Math.min(cap, (t / 1100) * 100);
      shown += (target - shown) * 0.12;
      if (target - shown < 0.4) shown = target;
      if (num.current) num.current.textContent = String(Math.floor(shown)).padStart(2, '0');
      setLine(Math.min(LINES.length - 1, Math.floor(shown / 26)));
      if (shown >= 100 && t > 1100) {
        sessionStorage.setItem('kk:intro', '1');
        setPhase('out');
        setTimeout(() => root.classList.remove('site-intro'), 380);
        setTimeout(() => setPhase('done'), 1300);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('load', onLoad);
      document.removeEventListener('kk:sheru-ready', onVideo);
      root.classList.remove('site-intro');
    };
  }, []);

  if (phase === 'done') return null;
  const out = phase === 'out';
  return (
    <div aria-hidden data-intro className="fixed inset-0 z-[90]">
      <div className={`absolute inset-0 bg-indigo transition-[clip-path] delay-150 duration-[900ms] ease-[cubic-bezier(.76,0,.24,1)] ${out ? '[clip-path:inset(0_0_100%_0)]' : '[clip-path:inset(0)]'}`} />
      <div className={`absolute inset-0 flex flex-col justify-between bg-ink p-6 text-white transition-[clip-path] duration-[800ms] ease-[cubic-bezier(.76,0,.24,1)] md:p-10 ${out ? '[clip-path:inset(0_0_100%_0)]' : '[clip-path:inset(0)]'}`}>
        <div className="flex items-center justify-between text-[11px] font-bold tracking-[.3em] text-white/50 uppercase">
          <span>KYA KARU?</span>
          <span className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ animationDelay: `${i * 0.15}s` }} className="size-1.5 rounded-full bg-indigo animate-[blink_1s_ease-in-out_infinite]" />
            ))}
          </span>
        </div>
        <div className="font-dev text-[clamp(28px,6vw,72px)] leading-[1.05] font-extrabold">
          <span className="block overflow-hidden">
            <span className="block animate-[lineUp_.8s_cubic-bezier(.16,1,.3,1)_both]">College में हूँ,</span>
          </span>
          <span className="block overflow-hidden">
            <span className="block animate-[lineUp_.8s_cubic-bezier(.16,1,.3,1)_.12s_both] text-[#b5a8ff]">अब क्या करूँ?</span>
          </span>
        </div>
        <div className="flex items-end justify-between gap-4">
          <span key={line} className="text-[12px] font-bold tracking-[.25em] text-white/60 uppercase animate-[dropIn_.4s_cubic-bezier(.16,1,.3,1)_both]">
            {LINES[line]}…
          </span>
          <span className="text-[clamp(80px,18vw,240px)] leading-[.8] font-black tabular-nums [font-stretch:125%]">
            <span ref={num}>00</span>
          </span>
        </div>
      </div>
    </div>
  );
}

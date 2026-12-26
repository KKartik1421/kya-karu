'use client';

/**
 * The website's motion layer (ADR 0035): Lenis smooth wheel scrolling (design 1), reveal-on-scroll
 * for anything marked `data-reveal`, and Space / the jump key stepping through the sections.
 * Everything is off with prefers-reduced-motion: plain scrolling, everything shown at once.
 */
import Lenis from 'lenis';
import { useEffect } from 'react';

let lenis: Lenis | null = null;

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Scroll to a section smoothly (Lenis when running, native otherwise). */
export function scrollToSection(target: string | number): void {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : null;
  const y = typeof target === 'number' ? target : el ? el.getBoundingClientRect().top + window.scrollY : 0;
  if (lenis) lenis.scrollTo(y, { duration: 1.6, force: true });
  else window.scrollTo({ top: y, behavior: reduced() ? 'auto' : 'smooth' });
}

/** Pause the page's smooth scroll while something sits on top of it (an opened card), and resume. */
export function holdScroll(hold: boolean): void {
  if (hold) {
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
  } else {
    lenis?.start();
    document.documentElement.style.overflow = '';
  }
}

/** Section stops for Space / the jump key, top to bottom. */
const STOPS = ['#top', '#story', '#bunty', '#extension', '#package', '#why', '#helper', '#squad', '#roadmap', '#ask'];

export function jumpNext(): void {
  const now = window.scrollY + 8;
  const ys = STOPS.map((s) => document.querySelector<HTMLElement>(s))
    .filter((e): e is HTMLElement => !!e)
    .map((e) => e.getBoundingClientRect().top + window.scrollY);
  const next = ys.find((y) => y > now + 4);
  scrollToSection(next ?? 0);
}

/** `jump`: Space steps through the homepage sections (off on pages without them). */
export function SiteMotion({ jump = true }: { jump?: boolean }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('site');

    if (!reduced()) {
      lenis = new Lenis({ lerp: 0.085, smoothWheel: true, anchors: true, autoRaf: true });
    }

    // Body flags the CSS uses: scrolled past the hero.
    const onScroll = () => root.classList.toggle('site-scrolled', window.scrollY > window.innerHeight * 0.35);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    // Reveal on scroll: each [data-reveal] gets .in when it comes into view (once).
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    document.querySelectorAll('[data-reveal]').forEach((el) => (reduced() ? el.classList.add('in') : io.observe(el)));

    // Dozens of looping animations run on this page: only the ones near the screen should cost anything.
    const near = new IntersectionObserver((entries) => entries.forEach((e) => e.target.toggleAttribute('data-off', !e.isIntersecting)), { rootMargin: '200px' });
    document.querySelectorAll('section, footer').forEach((el) => near.observe(el));

    const onKey = (e: KeyboardEvent) => {
      if (!jump || e.code !== 'Space' || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && t.closest('input, textarea, select, button, a, [contenteditable]')) return;
      e.preventDefault();
      jumpNext();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      near.disconnect();
      lenis?.destroy();
      lenis = null;
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
      root.classList.remove('site', 'site-scrolled');
    };
  }, [jump]);
  return null;
}

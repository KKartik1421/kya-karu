'use client';

/**
 * The squad dock in the website's side menu (ADR 0058). In the rail it's one round button (Sheru's face, a count badge);
 * hover, tap or focus it and the whole squad fans out to the right like a
 * dock. A live guide jumps straight into its part of the app; a coming guide opens its about
 * page. Built from the feature registry (ADR 0011), so a new guide appears, and lights up when
 * it goes live, without touching this file.
 */
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { SHERU, isOpenable, visibleFeatures } from '@kyakaru/core';
import { GuideAvatar } from '@/components/guide-avatar';
import { GUIDE_COLORS, GUIDE_MEDIA } from '@/lib/mascots';

export interface DockGuide {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  /** What they do, e.g. "Attendance & classes". */
  readonly role: string;
  readonly href: string;
  readonly live: boolean;
  /** "Live", "Beta" or "Phase 2". */
  readonly tag: string;
}

/** Sheru first (the leader, always there), then every visible guide from the registry. */
export function squadDock(): DockGuide[] {
  return [
    { id: SHERU.id, name: SHERU.name, emoji: SHERU.emoji, role: 'Ask me anything', href: '/ask', live: true, tag: 'Leader' },
    ...visibleFeatures().map((f) => {
      const live = isOpenable(f);
      return {
        id: f.guide.id,
        name: f.guide.name,
        emoji: f.guide.emoji,
        role: f.name,
        href: live ? f.route : `/guides/${f.guide.id}`,
        live,
        tag: live ? (f.status === 'beta' ? 'Beta' : 'Live') : `Phase ${f.phase}`,
      };
    }),
  ];
}

export function SquadDock() {
  const [guides] = useState(squadDock);
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const lead = guides[0]!;

  return (
    <div
      ref={wrap}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => !wrap.current?.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <button
        type="button"
        aria-label="The squad: jump to a guide"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="group relative grid size-11 place-items-center rounded-full bg-white shadow-[0_8px_22px_rgb(11_11_11/0.14)] transition-transform duration-300 hover:scale-110"
      >
        <GuideAvatar id={lead.id} emoji={lead.emoji} size={38} />
        <span className="absolute -top-1 -right-1 grid size-[18px] place-items-center rounded-full bg-indigo text-[9px] font-black text-white ring-2 ring-white transition-transform duration-300 group-hover:scale-110">
          {guides.length}
        </span>
      </button>

      {/* The dock: fans out to the right of the rail */}
      <div
        className={`absolute top-1/2 left-full z-10 pl-4 transition-all duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${open ? 'visible -translate-y-1/2 opacity-100' : 'invisible -translate-x-3 -translate-y-1/2 opacity-0'}`}
      >
        <div className="rounded-[28px] bg-white/80 p-3 pb-2 shadow-[0_18px_50px_rgb(60_52_44/0.22)] backdrop-blur-xl">
          <p className="px-1 pb-2 text-[10px] font-bold tracking-[.3em] text-mute uppercase">The squad · jump in</p>
          <ul className="flex items-end gap-1.5">
            {guides.map((g, i) => (
              <li
                key={g.id}
                style={{ transitionDelay: open ? `${60 + i * 45}ms` : '0ms' }}
                className={`transition-all duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${open ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}
              >
                <DockItem g={g} tabbable={open} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function DockItem({ g, tabbable }: { g: DockGuide; tabbable: boolean }) {
  const [peek, setPeek] = useState(false);
  const color = GUIDE_COLORS[g.id] ?? '#5b3df5';
  const loop = GUIDE_MEDIA[g.id]?.loop;
  return (
    <Link
      href={g.href}
      tabIndex={tabbable ? 0 : -1}
      aria-label={`${g.name}: ${g.role} (${g.live ? 'open' : `${g.tag}, coming soon`})`}
      data-cursor={g.live ? 'Open' : 'Soon'}
      onMouseEnter={() => setPeek(true)}
      onMouseLeave={() => setPeek(false)}
      onFocus={() => setPeek(true)}
      onBlur={() => setPeek(false)}
      className="group/item relative flex w-[62px] flex-col items-center gap-1 rounded-2xl px-1 pt-1 pb-1.5 outline-none focus-visible:ring-2 focus-visible:ring-indigo"
    >
      {/* Peek: the guide's clip (or picture) pops up above on hover */}
      <span
        aria-hidden
        className={`pointer-events-none absolute bottom-full left-1/2 mb-2 w-28 -translate-x-1/2 overflow-hidden rounded-2xl bg-ink text-left text-white shadow-[0_14px_34px_rgb(11_11_11/0.3)] transition-all duration-300 ease-[cubic-bezier(.16,1,.3,1)] ${peek ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-2 scale-90 opacity-0'}`}
        style={{ boxShadow: `0 0 0 2px ${color}, 0 14px 34px rgb(11 11 11 / .3)` }}
      >
        {loop && peek ? (
          <video src={loop} muted autoPlay loop playsInline className="aspect-[3/4] w-full object-cover object-top" />
        ) : (
          <span className="grid aspect-[3/4] w-full place-items-center text-5xl" style={{ background: `color-mix(in oklab, ${color} 30%, #0b0b0b)` }}>
            {g.emoji}
          </span>
        )}
        <span className="block px-2.5 py-2">
          <span className="block text-xs font-black">{g.name}</span>
          <span className="block text-[10px] leading-tight text-white/65">{g.role}</span>
          <span className="mt-1 inline-block rounded-full px-1.5 py-0.5 text-[8px] font-black tracking-widest uppercase" style={{ background: g.live ? color : 'rgb(255 255 255 / .15)' }}>
            {g.live ? `${g.tag} · open →` : `${g.tag} · soon`}
          </span>
        </span>
      </span>

      <span className="relative transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] group-hover/item:-translate-y-2 group-hover/item:scale-[1.22] group-focus-visible/item:-translate-y-2 group-focus-visible/item:scale-[1.22]">
        <GuideAvatar id={g.id} emoji={g.emoji} size={46} dim={!g.live} />
        {g.live && (
          <span className="absolute -right-0.5 -bottom-0.5 grid size-3.5 place-items-center rounded-full bg-white">
            <span className="absolute size-2 animate-ping rounded-full bg-[#16a34a]/60 motion-reduce:hidden" />
            <span className="relative size-2 rounded-full bg-[#16a34a]" />
          </span>
        )}
      </span>
      <span className="text-[10px] leading-none font-black">{g.name}</span>
      <span className={`text-[8px] leading-none font-bold tracking-widest uppercase ${g.live ? 'text-[#16a34a]' : 'text-mute'}`}>{g.tag}</span>
    </Link>
  );
}

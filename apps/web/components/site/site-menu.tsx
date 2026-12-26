'use client';

/**
 * The website menu (founder, 2026-12-19): not a top bar. A floating rail at the middle of the
 * left edge, a dot per section that slides its name out on hover and stretches indigo for the
 * section you're on. The top button opens a full-screen menu (design 1). On phones the rail
 * becomes one round button at the bottom left. Under the section dots sits the squad dock
 * (ADR 0058): every guide's face, to jump straight into their part of the app.
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LoginLink } from '@/components/login/login-link';
import { useAccount } from '@/lib/account';
import { GuideAvatar } from '@/components/guide-avatar';
import { DOWNLOAD, TELEGRAM } from '@/lib/edition';
import { scrollToSection } from './site-motion';
import { SquadDock, squadDock } from './squad-dock';

const ALL_SECTIONS = [
  { id: 'top', label: 'Sheru' },
  { id: 'story', label: 'The idea' },
  { id: 'bunty', label: 'Live now' },
  { id: 'extension', label: 'Telegram & browser' },
  { id: 'package', label: 'Whole package' },
  { id: 'why', label: 'Not a calendar' },
  { id: 'helper', label: 'Just a helper' },
  { id: 'squad', label: 'The squad' },
  { id: 'roadmap', label: 'Roadmap' },
] as const;
export const SECTIONS = ALL_SECTIONS.filter((s) => TELEGRAM || s.id !== 'extension').map((s) => (DOWNLOAD && s.id === 'extension' ? { ...s, label: 'Telegram' } : s));

export function SiteMenu() {
  const [open, setOpen] = useState(false);
  const [squad] = useState(squadDock);
  const [active, setActive] = useState<string>('top');
  const account = useAccount();

  useEffect(() => {
    const onScroll = () => {
      const line = window.innerHeight * 0.45;
      let on: string = ALL_SECTIONS[0].id;
      for (const s of SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= line) on = s.id;
      }
      setActive(on);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const go = (id: string) => {
    setOpen(false);
    scrollToSection(`#${id}`);
  };

  return (
    <>
      {/* Desktop rail: middle of the left edge */}
      <nav aria-label="Sections" className="fixed top-1/2 left-5 z-50 hidden -translate-y-1/2 md:block">
        <div className="flex flex-col items-center gap-2 rounded-full bg-white/45 p-2 shadow-[0_10px_40px_rgb(60_52_44/0.12)] backdrop-blur-md">
          <MenuButton open={open} onClick={() => setOpen((o) => !o)} />
          <ul className="my-1 flex flex-col items-center gap-1">
            {SECTIONS.map((s, i) => {
              const on = active === s.id;
              return (
                <li key={s.id} className="relative">
                  <button
                    type="button"
                    onClick={() => go(s.id)}
                    aria-current={on ? 'true' : undefined}
                    aria-label={s.label}
                    className="group relative grid h-7 w-10 place-items-center"
                  >
                    <span className={`block rounded-full transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${on ? 'h-5 w-1.5 bg-indigo' : 'size-1.5 bg-ink/35 group-hover:bg-ink'}`} />
                    <span
                      className={`pointer-events-none absolute left-full ml-3 flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold tracking-[.18em] whitespace-nowrap text-white uppercase opacity-0 transition-all duration-300 [font-stretch:115%] group-hover:translate-x-0 group-hover:opacity-100 ${on ? '-translate-x-1' : '-translate-x-2'}`}
                    >
                      <span className="text-white/50">{String(i + 1).padStart(2, '0')}</span>
                      {s.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <span aria-hidden className="h-px w-6 bg-ink/15" />
          <SquadDock />
          <span aria-hidden className="h-px w-6 bg-ink/15" />
          {DOWNLOAD ? null : account ? (
            <Link
              href="/me"
              aria-label="Your account"
              className="group relative grid size-11 place-items-center rounded-full bg-white text-sm font-black text-ink uppercase shadow-[0_8px_22px_rgb(11_11_11/0.18)] transition-transform duration-300 hover:scale-110"
            >
              {account.email.slice(0, 1)}
              <span className="pointer-events-none absolute left-full ml-3 -translate-x-2 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold tracking-[.12em] whitespace-nowrap text-white opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
                {account.email}
              </span>
            </Link>
          ) : (
            <LoginLink className="login-glow group relative grid size-11 place-items-center rounded-full bg-ink text-base text-white transition-transform duration-300 hover:scale-110">
              <span className="transition-transform duration-300 group-hover:rotate-12">🔑</span>
              <span className="pointer-events-none absolute left-full ml-3 -translate-x-2 rounded-full bg-ink px-3 py-1.5 text-[11px] font-bold tracking-[.18em] whitespace-nowrap uppercase opacity-0 transition-all duration-300 [font-stretch:115%] group-hover:translate-x-0 group-hover:opacity-100">
                Login
              </span>
            </LoginLink>
          )}
          <Link
            href="/home"
            aria-label="Open the app"
            className="group relative grid size-11 place-items-center rounded-full bg-indigo text-white shadow-[0_8px_22px_rgb(91_61_245/0.45)] transition-transform duration-300 hover:scale-110"
          >
            <span className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">↗</span>
            <span className="pointer-events-none absolute left-full ml-3 -translate-x-2 rounded-full bg-indigo px-3 py-1.5 text-[11px] font-bold tracking-[.18em] whitespace-nowrap uppercase opacity-0 transition-all duration-300 [font-stretch:115%] group-hover:translate-x-0 group-hover:opacity-100">
              Open the app
            </span>
          </Link>
        </div>
      </nav>

      {/* Phones: one round button, bottom left */}
      <div className="fixed bottom-5 left-4 z-50 md:hidden">
        <MenuButton open={open} onClick={() => setOpen((o) => !o)} big />
      </div>

      {/* Full-screen menu */}
      <div
        className={`fixed inset-0 z-40 flex flex-col overflow-y-auto overscroll-contain bg-bone/90 px-8 pt-12 pb-28 backdrop-blur-xl transition-opacity duration-500 [justify-content:safe_center] md:pl-32 md:pb-12 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        aria-hidden={!open}
        data-lenis-prevent
      >
        <ul className="space-y-1">
          {SECTIONS.map((s, i) => (
            <li key={s.id} style={{ transitionDelay: open ? `${i * 50}ms` : '0ms' }} className={`transition-all duration-700 ease-[cubic-bezier(.16,1,.3,1)] ${open ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'}`}>
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                onClick={() => go(s.id)}
                className="group flex items-baseline gap-4 text-left text-[clamp(34px,7vw,84px)] leading-[1.02] font-black tracking-[-.03em] uppercase [font-stretch:125%] transition-colors hover:text-indigo"
              >
                <span className="text-[.2em] font-medium tracking-[.2em] text-mute">{String(i + 1).padStart(2, '0')}</span>
                <span className="transition-transform duration-500 group-hover:translate-x-3">{s.label}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className={`mt-10 flex flex-wrap items-center gap-4 transition-all delay-300 duration-700 ${open ? 'opacity-100' : 'opacity-0'}`}>
          <Link tabIndex={open ? 0 : -1} href="/home" className="rounded-full bg-indigo px-6 py-3.5 text-sm font-black tracking-wider text-white uppercase shadow-[0_10px_30px_rgb(91_61_245/0.4)] transition-transform hover:scale-105">
            Open KYA KARU ↗
          </Link>
          {!DOWNLOAD && !account && (
            <LoginLink className="login-glow rounded-full bg-ink px-6 py-3.5 text-sm font-black tracking-wider text-white uppercase transition-transform hover:scale-105">
              🔑 Login
            </LoginLink>
          )}
        </div>
        <div className={`mt-8 transition-all delay-500 duration-700 ${open ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
          <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">The squad · jump in</p>
          <ul className="mt-3 flex flex-wrap gap-3">
            {squad.map((g, i) => (
              <li key={g.id}>
                <Link
                  tabIndex={open ? 0 : -1}
                  href={g.href}
                  onClick={() => setOpen(false)}
                  aria-label={`${g.name}: ${g.role}${g.live ? '' : ` (${g.tag}, coming soon)`}`}
                  className="group flex flex-col items-center gap-1"
                >
                  <span style={{ animationDelay: `${i * 0.2}s` }} className="inline-block animate-bob transition-transform duration-300 group-hover:scale-110">
                    <GuideAvatar id={g.id} emoji={g.emoji} size={52} dim={!g.live} />
                  </span>
                  <span className="text-[11px] font-black">{g.name}</span>
                  <span className={`text-[8px] font-bold tracking-widest uppercase ${g.live ? 'text-[#16a34a]' : 'text-mute'}`}>{g.tag}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

function MenuButton({ open, onClick, big = false }: { open: boolean; onClick: () => void; big?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={open ? 'Close menu' : 'Open menu'}
      aria-expanded={open}
      className={`group grid place-items-center rounded-full bg-ink text-white shadow-[0_8px_24px_rgb(11_11_11/0.25)] transition-transform duration-300 hover:scale-110 ${big ? 'size-14' : 'size-11'}`}
    >
      <span className="relative block h-3 w-4">
        <span className={`absolute left-0 h-0.5 w-4 rounded bg-white transition-all duration-300 ${open ? 'top-[5px] rotate-45' : 'top-0'}`} />
        <span className={`absolute top-[5px] left-0 h-0.5 rounded bg-white transition-all duration-300 ${open ? 'w-0 opacity-0' : 'w-2.5 group-hover:w-4'}`} />
        <span className={`absolute left-0 h-0.5 w-4 rounded bg-white transition-all duration-300 ${open ? 'top-[5px] -rotate-45' : 'top-[10px]'}`} />
      </span>
    </button>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SHERU, isOpenable, visibleFeatures } from '@kyakaru/core';
import { AccountRow } from '@/components/account-card';
import { LockRow } from '@/components/app-lock';
import { GuideAvatar } from '@/components/guide-avatar';
import { InstallButton } from '@/components/pwa';
import { DOWNLOAD } from '@/lib/edition';

/**
 * The desktop side menu (ADR 0020: web-centric). Same four main items as the
 * phone bottom bar, plus the squad read from the feature registry (ADR 0011),
 * so a new feature appears here by adding one registry entry.
 */
const MAIN = [
  { href: '/home', label: 'Home', emoji: '🏠' },
  { href: '/ask', label: 'Ask Sheru', emoji: SHERU.emoji },
  { href: '/squad', label: 'Squad', emoji: '🧩' },
  { href: '/me', label: 'Me', emoji: '🙂' },
] as const;

export function SideNav() {
  const pathname = usePathname();
  const features = visibleFeatures();
  const isOn = (href: string) => (pathname === href || pathname.startsWith(`${href}/`));

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col overflow-y-auto [&>*]:shrink-0 overscroll-contain border-r border-line bg-bone-2/70 px-5 py-7 backdrop-blur-xl [scrollbar-width:thin] lg:flex">
      <Link href="/home" className="group px-3 text-2xl font-black tracking-tight [font-stretch:125%]">
        KYA KARU<span className="inline-block text-indigo transition-transform duration-500 group-hover:rotate-12">?</span>
      </Link>
      <p className="mt-1 px-3 font-dev text-sm font-bold text-mute">College में हूँ, अब क्या करूँ?</p>

      <nav aria-label="Main" className="mt-8">
        <ul className="space-y-1">
          {MAIN.map((i) => {
            const on = isOn(i.href);
            return (
              <li key={i.href}>
                <Link
                  href={i.href}
                  aria-current={on ? 'page' : undefined}
                  className={`group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold transition-all duration-300 ${
                    on ? 'bg-ink text-white shadow-[0_10px_24px_rgb(11_11_11/0.18)]' : 'text-mute hover:bg-white/70 hover:text-ink'
                  }`}
                >
                  <span className="text-lg transition-transform duration-300 group-hover:scale-125">{i.emoji}</span>
                  {i.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <p className="mt-8 px-3 text-[10px] font-bold tracking-[.3em] text-mute uppercase">The squad</p>
      <ul className="mt-2 space-y-1">
        {features.map((f) => {
          const open = isOpenable(f);
          const on = isOn(f.route);
          const body = (
            <>
              <span className={`relative transition-transform duration-300 ${open ? 'group-hover:-rotate-12 group-hover:scale-110' : ''}`}>
                <GuideAvatar id={f.guide.id} emoji={f.guide.emoji} size={38} />
                {open && <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-[#16a34a] ring-2 ring-white" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-tight font-bold">{f.name}</span>
                <span className="block text-[11px] text-mute">{open ? `with ${f.guide.name}` : `Phase ${f.phase} · soon`}</span>
              </span>
              {f.status === 'beta' && <span className="rounded-full bg-indigo px-2 py-0.5 text-[9px] font-black tracking-widest text-white uppercase">Beta</span>}
            </>
          );
          return (
            <li key={f.id}>
              {open ? (
                <Link
                  href={f.route}
                  aria-current={on ? 'page' : undefined}
                  className={`group flex items-center gap-3 rounded-2xl px-2 py-1.5 transition-all duration-300 ${on ? 'bg-white shadow-[0_0_0_2px_var(--color-indigo)]' : 'hover:bg-white/70'}`}
                >
                  {body}
                </Link>
              ) : (
                <div className="flex items-center gap-3 rounded-2xl px-2 py-1.5 opacity-60">{body}</div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-auto space-y-1 pb-2">
        {DOWNLOAD ? <LockRow /> : <AccountRow />}
        <InstallButton variant="menu" />
      </div>
      <Link
        href="/ask"
        className="group flex items-center gap-3 overflow-hidden rounded-[22px] bg-indigo p-4 text-white shadow-[0_14px_34px_rgb(91_61_245/0.3)] transition-transform duration-500 hover:-translate-y-0.5"
      >
        <span className="shrink-0 rounded-full ring-2 ring-white/25 animate-bob">
          <GuideAvatar id={SHERU.id} emoji={SHERU.emoji} size={44} />
        </span>
        <span>
          <span className="block text-[10px] font-bold tracking-[.25em] text-white/70 uppercase">Confused?</span>
          <span className="block font-black uppercase [font-stretch:120%]">Ask Sheru</span>
        </span>
        <span className="ml-auto transition-transform duration-500 group-hover:rotate-45">↗</span>
      </Link>
    </aside>
  );
}

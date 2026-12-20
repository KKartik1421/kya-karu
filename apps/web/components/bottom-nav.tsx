'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useInstallWay } from '@/lib/pwa';

/**
 * The bottom bar stays fixed at four items forever (ADR 0011): features live
 * inside the Squad hub, so adding a feature never adds a tab here.
 */
const ITEMS = [
  { href: '/home', label: 'Home', icon: HomeIcon },
  { href: '/ask', label: 'Ask Sheru', icon: ChatIcon },
  { href: '/squad', label: 'Squad', icon: SquadIcon },
  { href: '/me', label: 'Me', icon: MeIcon },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  // A small dot on Me while the app can still be installed (the option lives on the Me tab).
  const canInstall = useInstallWay() !== 'installed';
  // Feature pages belong to the Squad tab.
  const active =
    ITEMS.find((i) => pathname.startsWith(i.href))?.href ??
    (['/share', '/offline'].includes(pathname) ? null : '/squad');

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[max(env(safe-area-inset-bottom),0.9rem)] lg:hidden"
    >
      <ul className="flex w-full max-w-md items-center justify-between gap-1 rounded-full bg-ink p-1.5 shadow-[0_12px_40px_rgb(11_11_11/0.28)]">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const on = active === href;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={on ? 'page' : undefined}
                className={`group flex h-12 items-center justify-center gap-2 rounded-full text-[11px] font-bold tracking-wider uppercase transition-all duration-500 ease-[cubic-bezier(.16,1,.3,1)] active:scale-95 ${
                  on ? 'bg-indigo text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                <span className="relative">
                  <Icon className={`size-5 transition-transform duration-500 ${on ? 'scale-110' : 'group-hover:-translate-y-0.5'}`} />
                  {href === '/me' && canInstall && !on && (
                    <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-indigo ring-2 ring-ink">
                      <span className="absolute inset-0 rounded-full bg-indigo animate-ping" />
                    </span>
                  )}
                </span>
                <span className={on ? 'inline' : 'sr-only'}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

type IconProps = { className?: string };

function HomeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </svg>
  );
}
function ChatIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 16h.01" />
    </svg>
  );
}
function SquadIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
    </svg>
  );
}
function MeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

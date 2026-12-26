'use client';

/**
 * The account on Me (ADR 0053): log in (through Sheru's curtain), or see who's logged in, edit
 * the answers from the welcome questions, switch to another account on this device (its password
 * and email code are asked, like any login), log out.
 */
import Link from 'next/link';
import { useState } from 'react';
import { LoginLink } from '@/components/login/login-link';
import { deviceAccounts, signOut, useAccount } from '@/lib/account';
import { guideSurface } from '@/lib/mascots';
import { useAppData, useHydrated } from '@/lib/store';

export function AccountCard() {
  const hydrated = useHydrated();
  const account = useAccount();
  const data = useAppData();
  const [sure, setSure] = useState(false);

  if (!hydrated) return <div className="h-40 rounded-[28px] bg-white/40" />;

  if (!account) {
    return (
      <div className="relative overflow-hidden rounded-[28px] p-5 text-white" style={guideSurface('sheru')}>
        <p className="text-[10px] font-bold tracking-[.3em] text-white/60 uppercase">🦁 Account</p>
        <p className="mt-1.5 text-2xl leading-tight font-black uppercase [font-stretch:120%]">Log in, keep your plan</p>
        <p className="mt-2 max-w-sm text-sm text-white/70">Every account has its own plan. Sharing a laptop with a hostel-mate? No tension, yours stays separate.</p>
        <LoginLink className="login-glow mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-black tracking-[.15em] text-ink uppercase transition-transform hover:-translate-y-0.5 [font-stretch:115%]">
          🔑 Login
        </LoginLink>
      </div>
    );
  }

  const name = data.profile?.name;
  const others = deviceAccounts().filter((a) => a.id !== account.id);

  return (
    <div className="relative overflow-hidden rounded-[28px] p-5 text-white" style={guideSurface('sheru')}>
      <div className="flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-2xl font-black text-ink uppercase shadow-lg">{(name || account.email).slice(0, 1)}</span>
        <div className="min-w-0">
          <p className="truncate text-xl font-black [font-stretch:115%]">{name || 'Hey you!'}</p>
          <p className="truncate text-sm text-white/65">{account.email}</p>
        </div>
      </div>
      <p className="mt-3 text-[11px] text-white/55">This account lives on this device. Cloud backup comes with the launch.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/welcome?edit=1" className="rounded-full bg-white px-4 py-2.5 text-xs font-black tracking-[.12em] text-ink uppercase transition-transform hover:-translate-y-0.5">
          ✏️ My answers
        </Link>
        {sure ? (
          <>
            <button type="button" onClick={() => signOut()} className="rounded-full bg-must px-4 py-2.5 text-xs font-black tracking-[.12em] uppercase">
              Yes, log out
            </button>
            <button type="button" onClick={() => setSure(false)} className="rounded-full bg-white/15 px-4 py-2.5 text-xs font-bold tracking-[.12em] uppercase">
              Not now
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setSure(true)} className="rounded-full bg-white/15 px-4 py-2.5 text-xs font-bold tracking-[.12em] uppercase transition hover:bg-white/25">
            Log out
          </button>
        )}
      </div>
      {sure && <p className="mt-2 text-[11px] text-white/60">Your plan stays on this device. Log in again to get it back.</p>}
      {others.length > 0 && (
        <div className="mt-4 border-t border-white/15 pt-3">
          <p className="text-[10px] font-bold tracking-[.25em] text-white/50 uppercase">Other accounts on this device</p>
          <ul className="mt-2 space-y-1">
            {others.map((a) => (
              <li key={a.id}>
                <LoginLink switchTo={a.email} label={`Log in as ${a.email}`} className="group flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-white/80 transition hover:bg-white/10">
                  <span className="min-w-0 flex-1 truncate">↔ {a.email}</span>
                  <span aria-hidden className="shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-12">🔒</span>
                </LoginLink>
              </li>
            ))}
          </ul>
          <p className="mt-1 px-3 text-[11px] text-white/50">Opening one needs its password and an email code.</p>
        </div>
      )}
    </div>
  );
}

/** The app's side menu: who's logged in, or a glowing Login. */
export function AccountRow() {
  const hydrated = useHydrated();
  const account = useAccount();
  const data = useAppData();
  if (!hydrated) return <div className="h-14" />;
  if (!account) {
    return (
      <LoginLink className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-all duration-300 hover:bg-white/70">
        <span className="login-glow grid size-9 place-items-center rounded-full bg-ink text-base transition-transform duration-300 group-hover:rotate-12">🔑</span>
        <span>
          <span className="block text-sm leading-tight font-bold">Login</span>
          <span className="block text-[11px] text-mute">Your plan, in your own account</span>
        </span>
      </LoginLink>
    );
  }
  const name = data.profile?.name;
  return (
    <Link href="/me" className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-all duration-300 hover:bg-white/70">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-sm font-black text-white uppercase transition-transform duration-300 group-hover:scale-110">{(name || account.email).slice(0, 1)}</span>
      <span className="min-w-0">
        <span className="block truncate text-sm leading-tight font-bold">{name || 'Logged in'}</span>
        <span className="block truncate text-[11px] text-mute">{account.email}</span>
      </span>
    </Link>
  );
}
